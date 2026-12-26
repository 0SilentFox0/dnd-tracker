import { describe, expect, it, vi } from 'vitest';

import { bareD20Rules } from '@/lib/__tests__/helpers/dnd5e-modules';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { ParticipantSide } from '@/lib/constants/battle';
import { patchParticipantSchema } from '@/lib/schemas/battle/battles';
import {
    context,
    hero,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { patchParticipantMutation } from '@/lib/server/battles/mutations/participants/patch-participant-mutation';
import { courageIn, withCourage } from '@/lib/test/courage';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { textsOf } from '@/lib/utils/battle/log/__tests__/event-text';
import {
    joinParticipant,
    splitParticipant,
} from '@/lib/utils/battle/store/split-participant';
import { processStartOfRound } from '@/lib/utils/battle/turn/round/round-start';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { D20_ERRORS } from '@/systems/d20/constants/errors';
import { legendaryActionSchema } from '@/systems/d20/rules/legendary/schema';
import { resolveSave } from '@/systems/d20/rules/saves/legendary';
import { createLegendaryMutation } from '@/systems/d20/server/battle/legendary/mutation';
import { lairStateData, lairStateOf } from '@/systems/lair/rules/state';
import type { BattleParticipant } from '@/types/battle';

const a = resolved({
    id: 'quake',
    name: 'Землетрус',
    trigger: { event: 'action' },
    limits: { lair: true },
    effects: [{ kind: 'changeScale', scale: 'courage', op: 'add', amount: 1 }],
});

const b = { ...a, id: 'fog', key: 'unit:dragon:fog', name: 'Туман' };

const inLair = (p: BattleParticipant, active: boolean): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        ...lairStateData(p, { active, baseResistances: 2 }),
    },
});

const dragon = (): BattleParticipant => {
    const p = participant('dragon', {
        name: 'Дракон',
        side: ParticipantSide.ENEMY,
    });

    const base = {
        ...p,
        battleData: {
            ...p.battleData,
            resolvedAbilities: [a, b],
            legendary: { actions: 3, actionsLeft: 3, resistLeft: 2 },
            lairResistances: 4,
        },
    };

    return withCourage(inLair(base, true), 0);
};

const legendaryMutation = createLegendaryMutation({ spell: vi.fn() });

const dm = (p: BattleParticipant, round = 1) =>
    context({
        isDM: true,
        userId: 'dm',
        participants: [hero, p],
        scene: { ...context().scene, round, turnIndex: 1 },
    });

const body = (key = a.key) =>
    legendaryActionSchema.parse({
        participantId: 'dragon',
        option: { kind: 'lair', abilityKey: key },
    });

const actor = (out: { participants: BattleParticipant[] }) =>
    out.participants.find((p) => p.basicInfo.id === 'dragon') ??
    (() => {
        throw new Error('dragon missing');
    })();

describe('lair actions', () => {
    it("works on the owner's turn without spending legendary actions, once a round", async () => {
        const out = await legendaryMutation(dm(dragon()), body());

        const p = actor(out);

        expect(p.battleData.legendary?.actionsLeft).toBe(3);
        expect(lairStateOf(p)).toMatchObject({
            usedRound: 1,
            lastKey: a.key,
        });
        expect(courageIn(p)).toBe(1);
        await expect(
            legendaryMutation(dm(p), body(b.key))
        ).rejects.toMatchObject({ message: API_ERRORS.LAIR_USED });
        await expect(legendaryMutation(dm(p, 2), body())).rejects.toMatchObject(
            { message: API_ERRORS.LAIR_REPEAT }
        );
        expect(
            lairStateOf(actor(await legendaryMutation(dm(p, 2), body(b.key))))
                ?.lastKey
        ).toBe(b.key);
        expect(
            lairStateOf(actor(await legendaryMutation(dm(p, 3), body())))
                ?.usedRound
        ).toBe(3);
    });

    it('rejects inactive lairs and players without spending', async () => {
        const p = inLair(dragon(), false);

        await expect(legendaryMutation(dm(p), body())).rejects.toMatchObject({
            message: API_ERRORS.LAIR_NOT_ACTIVE,
        });
        await expect(
            legendaryMutation({ ...dm(dragon()), isDM: false }, body())
        ).rejects.toMatchObject({ status: 403 });
        expect(p.battleData.abilityUsage).toBeUndefined();
    });

    it('is refused in a composition without the module', async () => {
        const ctx = dm(dragon());

        await expect(
            legendaryMutation(
                { ...ctx, meta: { ...ctx.meta, rules: bareD20Rules() } },
                body()
            )
        ).rejects.toMatchObject({ message: D20_ERRORS.LEGENDARY_UNKNOWN });
    });

    it('round start announces available lair actions and does not fire them', () => {
        const p = dragon();

        const out = processStartOfRound(
            [p],
            2,
            undefined,
            undefined,
            undefined,
            DEFAULT_RULES
        );

        expect(textsOf(out.hookMessages)).toEqual([
            '🏰 Ініціатива 20: дія лігва — Дракон',
        ]);
        expect(courageIn(out.updatedInitiativeOrder[0])).toBe(0);
    });
});

describe('DM lair toggles', () => {
    it('tracks spent resistances across toggles and round-trips with updated snapshot hash', () => {
        const p = inLair(dragon(), false);

        const stored = splitParticipant(p, { orderIndex: 1, isPending: false });

        const active = actor(
            patchParticipantMutation(
                dm(p),
                'dragon',
                patchParticipantSchema.parse({ lairActive: true })
            )
        );

        expect(active.battleData.legendary?.resistLeft).toBe(4);

        const spent = resolveSave(active, { success: false }).participant;

        expect(spent.battleData.legendary?.resistSpent).toBe(1);

        const off = actor(
            patchParticipantMutation(dm(spent), 'dragon', { lairActive: false })
        );

        expect(off.battleData.legendary?.resistLeft).toBe(1);

        const on = actor(
            patchParticipantMutation(dm(off), 'dragon', { lairActive: true })
        );

        expect(on.battleData.legendary?.resistLeft).toBe(3);

        const after = splitParticipant(on, { orderIndex: 1, isPending: false });

        expect(after.snapshotHash).not.toBe(stored.snapshotHash);
        expect(lairStateOf(joinParticipant(after, 'b1'))).toEqual(
            lairStateOf(on)
        );
    });

    it('allows only DM to toggle', () => {
        expect(() =>
            patchParticipantMutation(
                { ...dm(dragon()), isDM: false },
                'dragon',
                { lairActive: true }
            )
        ).toThrow();
    });

    it('rejects the toggle when the participant has no lair, without a log event', () => {
        const plain = participant('dragon', { side: ParticipantSide.ENEMY });

        expect(() =>
            patchParticipantMutation(dm(plain), 'dragon', { lairActive: true })
        ).toThrow(API_ERRORS.BATTLE_PARTICIPANT_FEATURE_UNAVAILABLE);
    });
});
