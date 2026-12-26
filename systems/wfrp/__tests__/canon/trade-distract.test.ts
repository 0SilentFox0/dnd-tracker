import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    context,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import type { ResolvedAttack } from '@/lib/utils/rules/systems/types';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import {
    isBeaten,
    isDistracted,
    isInFighting,
    withTradeMarker,
} from '@/systems/wfrp/rules/combat/maneuvers/trade-markers';
import {
    hasMomentum,
    withMomentum,
} from '@/systems/wfrp/rules/combat/momentum';
import {
    attackWith,
    ctxOf,
    unit,
} from '@/systems/wfrp/rules/combat/resolve-attack/__tests__/fixtures';
import { buildAttackSetup } from '@/systems/wfrp/rules/combat/resolve-attack/setup';
import { offerTrade } from '@/systems/wfrp/rules/combat/resolve-attack/steps/trade-damage';
import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune/fortune';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { withWfrpState } from '@/systems/wfrp/rules/state';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import { momentumMutation } from '@/systems/wfrp/server/battle/momentum-mutation';
import { talentActionMutation } from '@/systems/wfrp/server/battle/talent-action-mutation';
import type { BattleParticipant } from '@/types/battle';

const rules = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const withTalent = (p: BattleParticipant, name: string): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        resolvedAbilities: [
            trait([{ kind: 'wfrpTalent', talent: name }], { key: 'tal' }),
        ],
    },
});

const hit = (margin: number): ResolvedAttack =>
    ({
        isHit: true,
        lines: [],
        attackRoll: { isHit: true, isCritical: false, margin },
    }) as unknown as ResolvedAttack;

const setup = (talent: string, yes: boolean, trade = true) => {
    const attacker = withTalent(unit('a'), talent);

    const target = unit('t', ParticipantSide.ENEMY, 1);

    return {
        target,
        s: buildAttackSetup(
            ctxOf({
                attacker,
                target,
                attack: attackWith(),
                system: FORTUNE_INPUT.write({
                    kind: 'none',
                    ...(trade && { mods: { trade: true } }),
                }),
                crit: Object.assign(() => undefined, {
                    negate: () => yes,
                }) as never,
            })
        ),
    };
};

describe('blade-bind / weapon-wrest: trading damage', () => {
    it('blade-bind yes: no damage, target beaten', () => {
        const { s, target } = setup('beatBlade', true);

        const out = offerTrade(s, hit(1));

        expect(out.isHit).toBe(false);
        expect(isBeaten(out.targetUpdate!(target))).toBe(true);
    });

    it('blade-bind no, or no toggle: the hit stands', () => {
        expect(offerTrade(setup('beatBlade', false).s, hit(1)).isHit).toBe(
            true
        );
        expect(
            offerTrade(setup('beatBlade', true, false).s, hit(1)).isHit
        ).toBe(true);
    });

    it('weapon-wrest needs margin 4', () => {
        expect(offerTrade(setup('disarm', true).s, hit(3)).isHit).toBe(true);

        const out = offerTrade(setup('disarm', true).s, hit(4));

        expect(out.isHit).toBe(false);
        expect(
            JSON.stringify(
                out.targetUpdate!(unit('t')).battleData.activeEffects
            )
        ).toContain('disarmed');
    });
});

describe('diversion and short-blade-trick', () => {
    const at = (p: BattleParticipant, x: number) => ({
        ...p,
        abilities: { ...p.abilities, system: p.abilities.system ?? slotOf() },
        battleData: { ...p.battleData, position: { x, y: 5 } },
    });

    const me = (talent: string, momentum = false) =>
        withWfrpState(
            withTalent(
                at(participant('hero', { controlledBy: 'user-1' }), 5),
                talent
            ),
            momentum ? { momentum: true } : {}
        );

    const foe = (momentum = true) =>
        withWfrpState(
            at(
                participant('f', {
                    side: ParticipantSide.ENEMY,
                    controlledBy: 'dm',
                }),
                6
            ),
            momentum ? { momentum: true } : {}
        );

    const ctx = (ps: BattleParticipant[], rng: () => number) => {
        const c = context({ participants: ps, rng, isDM: true });

        return {
            ...c,
            meta: {
                ...c.meta,
                rules,
                map: { cols: 30, rows: 10, background: null, opacity: 0.3 },
            },
        };
    };

    const run = (
        talent: 'distract' | 'inFighter',
        roll: number,
        rng = () => 0.99
    ) =>
        talentActionMutation(ctx([me(talent), foe()], rng), {
            participantId: 'hero',
            targetId: 'f',
            talent,
            roll,
        });

    const after = (out: ReturnType<typeof run>, id: string) =>
        out.participants.find((p) => p.basicInfo.id === id)!;

    it('distract win: target loses Momentum, cannot regain it, Move spent', () => {
        const out = run('distract', 1);

        const f = after(out, 'f');

        expect(isDistracted(f)).toBe(true);
        expect(hasMomentum(f)).toBe(false);
        expect(hasMomentum(withMomentum(f, true))).toBe(false);
        expect(after(out, 'hero').battleData.movementUsed).toBeGreaterThan(0);
    });

    it('distract loss leaves the target alone but still costs the Move', () => {
        const out = run('distract', 100, () => 0.01);

        expect(isDistracted(after(out, 'f'))).toBe(false);
        expect(hasMomentum(after(out, 'f'))).toBe(true);
    });

    it('in-fighting win marks the target; the action is spent', () => {
        const out = run('inFighter', 1);

        expect(isInFighting(after(out, 'f'))).toBe(true);
        expect(after(out, 'hero').actionFlags.hasUsedAction).toBe(true);
    });

    it('the grip breaks for Momentum', () => {
        const gripped = withWfrpState(
            withTradeMarker(foe(), 'inFighting', 'hero', 1),
            { momentum: true }
        );

        const out = momentumMutation(
            ctx(
                [
                    {
                        ...gripped,
                        basicInfo: {
                            ...gripped.basicInfo,
                            id: 'hero',
                            side: ParticipantSide.ALLY,
                            controlledBy: 'user-1',
                        },
                    },
                ],
                () => 0.5
            ),
            { mode: 'leaveInFighting', participantId: 'hero' }
        );

        expect(isInFighting(out.participants[0])).toBe(false);
        expect(hasMomentum(out.participants[0])).toBe(false);
    });

    it('needs the talent and a near target', () => {
        expect(() =>
            talentActionMutation(
                ctx([me('warLeader'), foe()], () => 0.5),
                {
                    participantId: 'hero',
                    targetId: 'f',
                    talent: 'distract',
                    roll: 1,
                }
            )
        ).toThrow(WFRP_ERRORS.TALENT_ACTION_NO_TALENT);

        const far = at(foe(), 20);

        expect(() =>
            talentActionMutation(
                ctx([me('distract'), far], () => 0.5),
                {
                    participantId: 'hero',
                    targetId: 'f',
                    talent: 'distract',
                    roll: 1,
                }
            )
        ).toThrow(WFRP_ERRORS.TALENT_ACTION_RANGE);
    });
});
