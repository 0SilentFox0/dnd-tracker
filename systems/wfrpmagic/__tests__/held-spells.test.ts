import type { Spell } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/server/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    context,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { serverSpellMutation } from '@/lib/server/battles/mutations/spell/spell-default';
import { withPlacement } from '@/lib/utils/battle/pipeline/post-mutation';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { magicState, withMagicState } from '@/systems/wfrpmagic/rules/state';
import { dispelMutation } from '@/systems/wfrpmagic/server/dispel-mutation';
import type { BattleParticipant } from '@/types/battle';

type Preset = 'canon5e' | 'legacy';

const rulesOf = (preset: Preset) =>
    RulesetSchema.parse({ ...WFRP_RULES, edition: { preset } });

const mage = (id: string, side: ParticipantSide): BattleParticipant => {
    const p = participant(id, { side, controlledBy: 'user-1' });

    return {
        ...p,
        abilities: {
            ...p.abilities,
            ...wfrpAbilitiesOf({
                ...DEFAULT_CHARACTERISTICS,
                base: { ...DEFAULT_CHARACTERISTICS.base, int: 60, wp: 60 },
                skillAdvances: { 'language:magick': 10 },
            }),
        },
        spellcasting: {
            ...p.spellcasting,
            spellSlots: {},
            knownSpells: ['Shell', 'Haze', 'Bolt'],
        },
    };
};

const SHIELD = {
    kind: 'grantAbility',
    ability: {
        id: 'grant',
        name: 'Shell',
        trigger: { event: 'passive' },
        effects: [{ kind: 'wfrpWard', value: 7 }],
    },
    target: 'self',
    duration: { rounds: 5 },
};

const spell = (id: string, over: object = {}) =>
    ({
        id,
        campaignId: 'c1',
        level: 1,
        groupId: null,
        icon: null,
        dice: 0,
        dieSides: null,
        upcastDice: null,
        upcastTargets: null,
        resolution: { kind: 'auto' },
        raceModifiers: [],
        name: id,
        cost: 'action',
        casting: { magic: { cn: 2, kind: 'arcane', overcast: null } },
        targeting: { kind: 'self' },
        spellEffects: [SHIELD],
        ...over,
    }) as unknown as Spell;

const settled = (
    ctx: BattleMutationContext,
    out: MutationResult
): BattleMutationContext => {
    const { participants } = withPlacement(
        ctx.meta.map ?? null,
        { ...ctx.scene, participants: ctx.participants },
        out,
        false,
        ctx.meta.rules
    );

    return { ...ctx, participants, pending: out.pending };
};

const battle = (preset: Preset = 'canon5e'): BattleMutationContext => {
    const c = context({ isDM: true });

    // the reactive attempt of the round is spent, so no window opens on a cast
    const foe = withMagicState(mage('foe', ParticipantSide.ENEMY), {
        dispelRound: c.scene.round,
    });

    return {
        ...c,
        participants: [mage('hero', ParticipantSide.ALLY), foe],
        meta: { ...c.meta, rules: rulesOf(preset) },
    };
};

const cast = async (ctx: BattleMutationContext, row: Spell) =>
    settled(
        ctx,
        await serverSpellMutation(
            {
                loadSpell: vi.fn(async () => row),
                loadPool: async () => ({ units: [], races: [] as never }),
            },
            {}
        )(ctx, {
            casterId: 'hero',
            spellId: row.id,
            targetIds: [],
            diceRolls: [],
            castRoll: 10,
            interrupt: false,
        } as never)
    );

const fresh = (ctx: BattleMutationContext): BattleMutationContext => ({
    ...ctx,
    participants: ctx.participants.map((p) => ({
        ...p,
        actionFlags: { ...p.actionFlags, hasUsedAction: false },
    })),
});

const of = (ctx: BattleMutationContext, id = 'hero') =>
    ctx.participants.find((p) => p.basicInfo.id === id)!;

const names = (ctx: BattleMutationContext) =>
    of(ctx).battleData.activeEffects.map((e) => e.name);

const heldNames = (ctx: BattleMutationContext) =>
    magicState(of(ctx)).held?.map((h) => h.spellName);

const dispel = (ctx: BattleMutationContext, castId?: string, roll = 1) => {
    const out = dispelMutation(
        { ...ctx, scene: { ...ctx.scene, turnIndex: 1 } },
        {
            participantId: 'foe',
            targetId: 'hero',
            mode: 'persistent',
            roll,
            ...(castId && { castId }),
        }
    );

    return settled(ctx, out);
};

describe('a lasting canon spell is held by its caster', () => {
    it('and a persistent Dispel ends it with its effects', async () => {
        const on = await cast(battle(), spell('Shell'));

        expect(names(on)).toEqual(['Shell']);
        expect(magicState(of(on)).held).toEqual([
            {
                castId: of(on).battleData.activeEffects[0].concentrationOf
                    ?.castId,
                spellName: 'Shell',
                cn: 2,
            },
        ]);

        const off = dispel(on);

        expect(names(off)).toEqual([]);
        expect(magicState(of(off)).held).toBeUndefined();
        expect(() => dispel(fresh(off))).toThrow('wfrpErrors.dispelNoTarget');
    });

    it.each([0, 3])(
        '[p235, p237] a petty spell (card CN %i) is held at CN 0: one passed test ends it',
        async (cn) => {
            const on = await cast(
                battle(),
                spell('Shell', {
                    casting: { magic: { cn, kind: 'petty', overcast: null } },
                })
            );

            expect(magicState(of(on)).held).toMatchObject([
                { spellName: 'Shell', cn: 0 },
            ]);

            const failed = dispel(on, undefined, 97);

            expect(names(failed)).toEqual(['Shell']);
            expect(names(dispel(fresh(failed)))).toEqual([]);
        }
    );

    it('several at once, and the Dispel ends the one it names', async () => {
        const one = await cast(battle(), spell('Shell'));

        const two = await cast(fresh(one), spell('Haze'));

        expect(names(two)).toEqual(['Shell', 'Haze']);

        const held = magicState(of(two)).held!;

        expect(held.map((h) => h.spellName)).toEqual(['Shell', 'Haze']);
        expect(names(dispel(two, held[1].castId))).toEqual(['Shell']);
        expect(names(dispel(two))).toEqual(['Haze']);
        expect(() => dispel(two, 'nope')).toThrow('wfrpErrors.dispelNoTarget');
    });

    it('until its effects run out', async () => {
        const on = await cast(battle(), spell('Shell'));

        const gone = {
            ...on,
            participants: on.participants.map((p) => ({
                ...p,
                battleData: { ...p.battleData, activeEffects: [] },
            })),
        };

        const out = withPlacement(
            null,
            { ...gone.scene, participants: gone.participants },
            {
                participants: gone.participants,
                pending: [],
                events: [],
            } as never,
            false,
            gone.meta.rules
        );

        expect(
            magicState(out.participants.find((p) => p.basicInfo.id === 'hero')!)
                .held
        ).toBeUndefined();
        expect(out.events).toEqual([]);
    });

    it('its zone lives while it is held', async () => {
        const on = await cast(battle(), spell('Shell'));

        const { sustain } = ruleSystemOf(on.meta.rules).magic;

        const tag = of(on).battleData.activeEffects[0].concentrationOf!;

        expect(sustain.anchorLive(on.participants, tag)).toBe(true);
        expect(sustain.anchorLive(dispel(on).participants, tag)).toBe(false);
        expect(sustain.anchorLive([], tag)).toBe(true);
        expect(sustain.anchorLive([], undefined)).toBe(true);
    });
});

describe('nothing is held', () => {
    it.each([
        [
            'an instant spell',
            'canon5e',
            { spellEffects: [{ kind: 'heal', amount: 1, target: 'self' }] },
        ],
        [
            'a prayer',
            'canon5e',
            { casting: { magic: { cn: 0, kind: 'blessing', overcast: null } } },
        ],
        ['a legacy spell', 'legacy', {}],
    ] as const)('%s', async (_name, preset, over) => {
        const on = await cast(battle(preset), spell('Shell', over));

        expect(heldNames(on)).toBeUndefined();
        expect(
            of(on).battleData.activeEffects.some((e) => e.concentrationOf)
        ).toBe(false);
    });
});
