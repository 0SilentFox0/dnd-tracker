import { countDownRoundEffects } from './effects';
import { runTurnHooks } from './hooks';
import { initiativeSlot } from './initiative';
import { runJoinTriggers } from './join-triggers';

import { textRef } from '@/lib/i18n/text-ref';
import { applyBakedAuras } from '@/lib/utils/abilities/build/bake';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run-abilities';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { applyDamageConsequences } from '@/lib/utils/battle/damage/consequences';
import { summonsOf } from '@/lib/utils/battle/participant/reserve';
import { liftExpiredSuppression } from '@/lib/utils/battle/spell/suppress';
import type { Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { LogLine } from '@/types/text';

export function processStartOfRound(
    initiativeOrder: BattleParticipant[],
    currentRound: number,
    pendingSummons: BattleParticipant[] = [],
    rng: Rng = Math.random,
    map: BattleMapConfig | null | undefined,
    rules: Ruleset
): {
    updatedInitiativeOrder: BattleParticipant[];
    message: LogLine;
    triggerMessages: LogLine[];
    hookMessages: LogLine[];
    psychology: { lines: LogLine[]; targets: BattleAction['targets'] };
} {
    const baseOrder = (initiativeOrder || []).filter(
        (p) => !p.basicInfo?.isExtraTurnSlot
    );

    const summons = summonsOf(pendingSummons);

    const updatedOrder = summons.reduce((order, s) => {
        const at = initiativeSlot(order, s, rules);

        return [...order.slice(0, at), s, ...order.slice(at)];
    }, baseOrder);

    const newSummonIds = new Set(summons.map((p) => p.basicInfo.id));

    const ctx = { round: currentRound, rng, map, rules };

    const messages: LogLine[] = [];

    let order = updatedOrder;

    let psychology: { lines: LogLine[]; targets: BattleAction['targets'] } = {
        lines: [],
        targets: [],
    };

    if (newSummonIds.size > 0) {
        order = applyBakedAuras(order, newSummonIds);

        const joined = runJoinTriggers(order, ctx, [...newSummonIds]);

        order = joined.participants;
        messages.push(...joined.messages);
        psychology = joined.psychology;
    }

    const round = runAbilities(order, { type: 'roundStart' }, ctx);

    messages.push(...round.messages);

    const roundHooks = ruleSystemOf(rules).combat.turn?.onRoundStart;

    const hooked = roundHooks
        ? runTurnHooks(roundHooks, {
              participants: round.participants,
              round: currentRound,
              rng,
              map,
              rules,
              applyDamage: applyDamageConsequences,
          })
        : { participants: round.participants, messages: [] };

    const sortedOrder = hooked.participants;

    return {
        updatedInitiativeOrder: sortedOrder.map((p) =>
            liftExpiredSuppression(countDownRoundEffects(p), currentRound)
        ),
        message: textRef('battleLog.round.start', { round: currentRound }),
        triggerMessages: messages,
        psychology,
        hookMessages: hooked.messages,
    };
}
