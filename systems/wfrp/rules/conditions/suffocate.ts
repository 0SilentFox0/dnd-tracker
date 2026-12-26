import { participantStats } from '../combat/participant';
import { editionOf } from '../edition';
import { applyWfrpConditionTo } from './apply';

import { CombatStatus } from '@/lib/constants/battle';
import {
    collectModifiers,
    dynamicTextRef,
    findParticipant,
    isActive,
    replaceParticipant,
    textRef,
} from '@/lib/utils/battle/kit';
import type {
    TurnHook,
    TurnStartCtx,
} from '@/lib/utils/rules/systems/types';
import { startSuffocationTimer } from '@/systems/wfrp/rules/combat/crit/critical';
import { inflictWounds } from '@/systems/wfrp/rules/combat/damage/direct-damage';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

const suffocating = (p: BattleParticipant): boolean =>
    collectModifiers([p], p.basicInfo.id, { systemKind: 'wfrpSuffocate' })
        .entries.length > 0;

/** Suffocation (p169): -1 Wound at the start of the turn; at 0 the bearer drops unconscious and dies after TB rounds */
export const wfrpSuffocateTurnStart: TurnHook<TurnStartCtx> = (ctx) => {
    const start = findParticipant(ctx.participants, ctx.id);

    const idle = { participants: ctx.participants, messages: [] };

    if (
        !start ||
        start.combatStats.status === CombatStatus.DEAD ||
        !suffocating(start)
    )
        return idle;

    let participants = ctx.participants;

    const messages: LogLine[] = [];

    if (start.combatStats.currentHp > 0) {
        const r = inflictWounds(participants, ctx.id, 1, ctx);

        participants = r.participants;

        messages.push(
            textRef('battleWfrp.log.tick.suffocate', {
                name: start.basicInfo.name,
                damage: 1,
            }),
            ...r.messages
        );
    }

    let now = findParticipant(participants, ctx.id) ?? start;

    if (
        now.combatStats.currentHp > 0 ||
        now.combatStats.status === CombatStatus.DEAD
    )
        return {
            participants,
            messages,
            downed: !isActive(now),
        };

    if (now.combatStats.status !== CombatStatus.UNCONSCIOUS)
        now = applyWfrpConditionTo(now, {
            key: 'unconscious',
            levels: 1,
            round: ctx.round,
            sourceName: dynamicTextRef('battleWfrp.log.tick.suffocateSource'),
            edition: editionOf(ctx.rules),
        }).participant;

    const timed = startSuffocationTimer(now);

    if (timed !== now || now !== findParticipant(participants, ctx.id))
        messages.push(
            textRef('battleWfrp.log.tick.suffocateOut', {
                name: now.basicInfo.name,
                rounds: participantStats(now)?.tb ?? 0,
            })
        );

    return {
        participants: replaceParticipant(participants, timed),
        messages,
        downed: true,
    };
};
