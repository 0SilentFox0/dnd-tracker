import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    context,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { mulberry32 } from '@/lib/utils/common/rng';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import type { CastTestCtx } from '@/lib/utils/rules/systems/types';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { assertWfrpAction } from '@/systems/wfrp/rules/combat/assert-action';
import { hasMomentum } from '@/systems/wfrp/rules/combat/momentum';
import { caster } from '@/systems/wfrp/rules/magic/__tests__/fixtures';
import { wfrpCastTest } from '@/systems/wfrp/rules/magic/cast-test';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import { channelMutation } from '@/systems/wfrp/server/battle/channel-mutation';
import { disengageMutation } from '@/systems/wfrp/server/battle/disengage-mutation';
import { momentumMutation } from '@/systems/wfrp/server/battle/momentum-mutation';
import type { BattleParticipant } from '@/types/battle';

const rules = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const talent = (name: string) => ({ kind: 'wfrpTalent', talent: name });

const withTalent = (
    p: BattleParticipant,
    name?: string
): BattleParticipant => ({
    ...p,
    abilities: { ...p.abilities, system: p.abilities.system ?? slotOf() },
    battleData: {
        ...p.battleData,
        resolvedAbilities: name ? [trait([talent(name)], { key: 'tal' })] : [],
    },
});

const at = (
    p: BattleParticipant,
    x: number,
    y: number,
    state: Parameters<typeof withWfrpState>[1] = {}
) =>
    withWfrpState(
        { ...p, battleData: { ...p.battleData, position: { x, y } } },
        state
    );

const hero = (state = {}) =>
    at(
        withTalent(participant('hero', { controlledBy: 'user-1' })),
        5,
        5,
        state
    );

const mate = (id: string, x: number, y: number, drilled = true) =>
    at(
        withTalent(
            participant(id, {
                side: ParticipantSide.ALLY,
                controlledBy: 'user-2',
            }),
            drilled ? 'drilled' : undefined
        ),
        x,
        y,
        { engagedWith: { f: 2 } }
    );

const foe = (id: string, x: number, y: number, engaged: string[] = ['hero']) =>
    at(
        withTalent(
            participant(id, { side: ParticipantSide.ENEMY, controlledBy: 'dm' })
        ),
        x,
        y,
        { engagedWith: Object.fromEntries(engaged.map((e) => [e, 2])) }
    );

const ctx = (participants: BattleParticipant[]) => {
    const c = context({ participants, rng: () => 0.5, isDM: true });

    return { ...c, meta: { ...c.meta, rules } };
};

describe('formation-drill (drilled): free Disengage', () => {
    const engagedHero = hero({ engagedWith: { f: 2 } });

    it('is free of a test when a drilled neighbour also engages the foe', () => {
        const ps = [
            engagedHero,
            mate('m', 5, 6),
            foe('f', 6, 5, ['hero', 'm']),
        ];

        const out = disengageMutation(ctx(ps), { participantId: 'hero' });

        const after = out.participants.find((p) => p.basicInfo.id === 'hero')!;

        expect(after.actionFlags.hasUsedAction).toBe(false);
        expect(JSON.stringify(out.events)).toContain('disengageDrilled');
    });

    it('does not spend the Momentum the hero holds', () => {
        const ps = [
            hero({ engagedWith: { f: 2 }, momentum: true }),
            mate('m', 5, 6),
            foe('f', 6, 5, ['hero', 'm']),
        ];

        const out = disengageMutation(ctx(ps), { participantId: 'hero' });

        expect(
            hasMomentum(
                out.participants.find((p) => p.basicInfo.id === 'hero')!
            )
        ).toBe(true);
    });

    it('still asks for a test when the foe is not covered', () => {
        const ps = [
            engagedHero,
            withWfrpState(mate('m', 5, 6), { engagedWith: {} }),
            foe('f', 6, 5, ['hero']),
        ];

        expect(() =>
            disengageMutation(ctx(ps), { participantId: 'hero' })
        ).toThrow();
    });

    it('a neighbour without the talent covers nothing', () => {
        const ps = [
            engagedHero,
            mate('m', 5, 6, false),
            foe('f', 6, 5, ['hero', 'm']),
        ];

        expect(() =>
            disengageMutation(ctx(ps), { participantId: 'hero' })
        ).toThrow();
    });
});

describe('drilled: Momentum passes along the line', () => {
    const holder = () => withTalent(hero({ momentum: true }), 'drilled');

    it('the holder loses Momentum, adjacent drilled allies gain it', () => {
        const ps = [holder(), mate('m', 5, 6), mate('far', 9, 9)];

        const out = momentumMutation(ctx(ps), {
            mode: 'drilled',
            participantId: 'hero',
            allyIds: ['m'],
        });

        const byId = (id: string) =>
            out.participants.find((p) => p.basicInfo.id === id)!;

        expect(hasMomentum(byId('hero'))).toBe(false);
        expect(hasMomentum(byId('m'))).toBe(true);
        expect(hasMomentum(byId('far'))).toBe(false);
    });

    it('rejects a far ally and a holder without the talent', () => {
        const ps = [holder(), mate('m', 5, 6), mate('far', 9, 9)];

        expect(() =>
            momentumMutation(ctx(ps), {
                mode: 'drilled',
                participantId: 'hero',
                allyIds: ['far'],
            })
        ).toThrow(WFRP_ERRORS.DRILLED_ALLY_INVALID);

        expect(() =>
            momentumMutation(ctx([hero({ momentum: true }), mate('m', 5, 6)]), {
                mode: 'drilled',
                participantId: 'hero',
                allyIds: ['m'],
            })
        ).toThrow(WFRP_ERRORS.DRILLED_NO_TALENT);
    });
});

describe('battle-weaver (warWizard)', () => {
    const wizard = (state = {}) =>
        withTalent(
            withWfrpState(
                {
                    ...caster(),
                    actionFlags: {
                        ...caster().actionFlags,
                        hasUsedAction: true,
                    },
                },
                { momentum: true, ...state }
            ),
            'warWizard'
        );

    it('waives the Action of a CN 5 cast, not of a CN 6 one', () => {
        expect(
            assertWfrpAction({ kind: 'cast', actor: wizard(), cn: 5 })
        ).toEqual({ waivesAction: true });
        expect(
            assertWfrpAction({ kind: 'cast', actor: wizard(), cn: 6 })
        ).toBeUndefined();
    });

    it('needs Momentum and a spent Action', () => {
        const noMomentum = withWfrpState(wizard(), { momentum: undefined });

        expect(
            assertWfrpAction({ kind: 'cast', actor: noMomentum, cn: 3 })
        ).toBeUndefined();
        expect(
            assertWfrpAction({
                kind: 'cast',
                actor: {
                    ...wizard(),
                    actionFlags: {
                        ...wizard().actionFlags,
                        hasUsedAction: false,
                    },
                },
                cn: 3,
            })
        ).toBeUndefined();
    });

    it('the cast costs the Momentum and closes magic for the turn', () => {
        const spell = {
            id: 's',
            name: 'Bolt',
            level: 1,
            groupId: null,
            definition: {},
        } as unknown as CastTestCtx['spell'];

        const r = wfrpCastTest({
            caster: wizard(),
            spell,
            magic: { cn: 4, kind: 'arcane', overcast: 'dice', missile: true },
            rules,
            rng: mulberry32(1),
            presetRoll: 20,
        });

        const after = r.casterUpdate?.(wizard());

        expect(after && hasMomentum(after)).toBe(false);
        expect(after && wfrpState(after).noMagicThisTurn).toBe(true);
    });

    it('after that cast neither casting nor channelling is allowed', () => {
        const spent = wizard({ noMagicThisTurn: true });

        expect(() =>
            assertWfrpAction({ kind: 'cast', actor: spent, cn: 2 })
        ).toThrow();

        const c = ctx([
            { ...spent, basicInfo: { ...spent.basicInfo, id: 'hero' } },
        ]);

        expect(() =>
            channelMutation(c, { participantId: 'hero', serverRoll: true })
        ).toThrow();
    });

    it('a normal cast with the Action free is untouched', () => {
        const fresh = withTalent(
            withWfrpState(caster(), { momentum: true }),
            'warWizard'
        );

        expect(
            assertWfrpAction({ kind: 'cast', actor: fresh, cn: 3 })
        ).toBeUndefined();
    });
});
