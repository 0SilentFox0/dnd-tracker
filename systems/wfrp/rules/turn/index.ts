import { wfrpBlindedTurnEnd } from '../conditions/blinded';
import { wfrpNauseaTurnEnd } from '../conditions/nausea';
import {
    wfrpSpellRulesTurnEnd,
    wfrpSpellRulesTurnStart,
} from '../conditions/spell-rules';
import { wfrpSuffocateTurnStart } from '../conditions/suffocate';
import { wfrpConditionsTurnStart } from '../conditions/tick';
import { wfrpEndTurnState, wfrpResetState } from '../state-parts';
import { wfrpAdvantageDrain } from './advantage-drain';
import { wfrpBurdenRefresh } from './burden-refresh';
import { wfrpRegenerate, wfrpSwarmRoundEnd } from './creature-hooks';
import { wfrpEngagementAge } from './engagement-age';
import { wfrpOnMoveEnd } from './move-end';
import { wfrpRoundOrder } from './round-order';
import { wfrpOnSkippedTurn } from './skipped-turn';

import type { RuleSystemTurn } from '@/lib/utils/rules/systems/types';

export const WFRP_TURN: RuleSystemTurn = {
    resetState: [wfrpResetState],
    onTurnStart: [
        (ctx) => wfrpConditionsTurnStart(ctx.participants, ctx.id, ctx),
        wfrpSuffocateTurnStart,
        wfrpSpellRulesTurnStart,
        wfrpRegenerate,
        wfrpBurdenRefresh,
    ],
    onSkippedTurn: [wfrpOnSkippedTurn],
    onMoveEnd: [wfrpOnMoveEnd],
    onTurnEnd: [
        wfrpNauseaTurnEnd,
        wfrpBlindedTurnEnd,
        wfrpEndTurnState,
        wfrpSpellRulesTurnEnd,
    ],
    onRoundStart: [
        wfrpSwarmRoundEnd,
        wfrpEngagementAge,
        wfrpRoundOrder,
        wfrpAdvantageDrain,
    ],
};
