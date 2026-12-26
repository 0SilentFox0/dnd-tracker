import { wfrpFearRound } from './rules/fear-round';

import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import {
    cleanseFear,
    isAfraid,
    isAfraidOf,
} from '@/systems/wfrppsychology/rules/fear';
import { markWarLeader } from '@/systems/wfrppsychology/rules/fear-test';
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
} from '@/systems/wfrppsychology/rules/passions';
import { wfrpFlagellantFrenzy } from '@/systems/wfrppsychology/rules/passions/flagellant';
import { wfrpVentAfterAttack } from '@/systems/wfrppsychology/rules/passions/vent';
import { wfrpPsychology } from '@/systems/wfrppsychology/rules/psychology';
import { wfrpPsychologyGate } from '@/systems/wfrppsychology/rules/psychology-gate';
import {
    PSYCHOLOGY,
    redactPsychologySlot,
} from '@/systems/wfrppsychology/rules/state';

export const WFRPPSYCHOLOGY_MODULE = defineAddon<RuleSystemDefinition>(() => ({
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
                leadershipGained: [markWarLeader],
                psychologyCleansed: [cleanseFear],
                concealedLines: [
                    'wfrpPsychology.log.psychologyPass',
                    'wfrpPsychology.log.psychologyFail',
                    'battleWfrp.log.psychologyPass',
                    'battleWfrp.log.psychologyFail',
                ],
            },
        },
    },
    participant: {
        upgradeState: [PSYCHOLOGY.upgrade],
        redactSlot: [redactPsychologySlot],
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
}));
