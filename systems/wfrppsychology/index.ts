import { isAfraid, isAfraidOf } from '../traits/fear';
import {
    assertFrenzyMove,
    assertPassions,
    frenzyDamage,
    hatredAttackSl,
    wfrpFrenzyReset,
    wfrpFrenzyRoundStart,
    wfrpFrenzyTurnStart,
    wfrpHatredKill,
    wfrpPassionsJoin,
    wfrpPassionsRoundStart,
} from '../traits/passions';
import { wfrpFlagellantFrenzy } from '../traits/passions/flagellant';
import { wfrpVentAfterAttack } from '../traits/passions/vent';
import { wfrpFearRound, wfrpPsychology } from '../traits/psychology';
import { wfrpPsychologyGate } from '../turn/psychology-gate';

import type { Addon } from '@/lib/utils/rules/systems/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';

export const PSYCHOLOGY_GROUP: Addon<RuleSystemDefinition> = {
    id: 'psychology',
    build: () => ({
        ext: {
            wfrp: {
                combat: {
                    assertAction: [assertPassions],
                    assertMoveEnd: [assertFrenzyMove],
                    momentumBlocked: [isAfraid],
                    attackSl: [hatredAttackSl],
                    meleeAdvantage: [
                        ({ attacker, target }) =>
                            isAfraidOf(target, attacker.basicInfo.id) ? 1 : 0,
                    ],
                    damageBonus: [frenzyDamage],
                },
            },
        },
        combat: {
            onDamaged: [wfrpFlagellantFrenzy],
            afterAttack: [wfrpVentAfterAttack, wfrpHatredKill],
            turn: {
                resetState: [wfrpFrenzyReset],
                onTurnStart: [
                    (ctx) => wfrpFrenzyTurnStart(ctx.participants, ctx.id, ctx),
                ],
                actGates: [wfrpPsychologyGate],
                onRoundStart: [
                    (ctx) => wfrpFearRound(ctx.participants, ctx),
                    (ctx) => wfrpFrenzyRoundStart(ctx.participants, ctx),
                    (ctx) => wfrpPassionsRoundStart(ctx.participants, ctx),
                ],
                onJoin: [
                    (ctx) => wfrpPsychology(ctx.participants, ctx),
                    (ctx) => wfrpPassionsJoin(ctx.participants, ctx),
                ],
            },
        },
    }),
};
