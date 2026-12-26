import { planDrag } from './grapple';

import {
    actionReason,
    actionsOf,
    battleActionToEvent,
    findFlags,
    findParticipant,
    type MovementInput,
    type MovementResult,
    replaceParticipant,
    resolveLeaveReach,
    ruleErrorOf,
    textRef,
} from '@/lib/utils/battle/kit';
import type { MoveHookResult } from '@/lib/utils/rules/systems/types';
import type { NewBattleEvent } from '@/lib/utils/systems-kit/battle';
import { releaseGrapples } from '@/systems/d20/rules/actions/grapple/links';
import type { LogLine } from '@/types/text';

function runMoveHooks(input: MovementInput): MoveHookResult | null {
    const { path, mover, rules } = input;

    const start = mover.battleData.position;

    if (!path || !start) return null;

    let out: MoveHookResult | null = null;

    for (const hook of [resolveLeaveReach, ...(actionsOf(rules).onMove ?? [])]) {
        const participants = out?.participants ?? input.participants;

        const next = hook({
            ...input,
            path,
            start,
            participants,
            mover: findParticipant(participants, mover.basicInfo.id) ?? mover,
            sceneState: out?.sceneState ?? input.sceneState,
        });

        if (!next) continue;

        out = out
            ? {
                  ...next,
                  sceneState: next.sceneState ?? out.sceneState,
                  actions: [...out.actions, ...next.actions],
                  messages: [...out.messages, ...next.messages],
              }
            : next;

        if (next.stopAt) break;
    }

    return out;
}

export function resolveMovement(input: MovementInput): MovementResult {
    const { map, participants, mover, to, path, budget, cost } = input;

    const messages: LogLine[] = [];

    const events: NewBattleEvent[] = [];

    let base = participants;

    let current = mover;

    let destination = to;

    let spent = cost;

    const towed = planDrag({ map, participants, mover, to, path });

    const opportunity = runMoveHooks({
        ...input,
        inTow: towed?.targets.map((t) => t.id),
    });

    if (opportunity) {
        base = opportunity.participants;
        current = findParticipant(base, mover.basicInfo.id) ?? mover;
        messages.push(...opportunity.messages);
        events.push(...opportunity.actions.map(battleActionToEvent));

        if (opportunity.stopAt) {
            destination = opportunity.stopAt;
            spent = opportunity.cost;
        }
    }

    const plan = opportunity?.stopAt ? null : towed;

    for (const id of plan?.blocked ?? []) {
        const out = releaseGrapples(
            base,
            mover.basicInfo.id,
            textRef('battleActions.grapple.reasons.noRoom'),
            id
        );

        base = out.participants;
        messages.push(...out.messages);
    }

    const dragged = plan?.targets ?? [];

    if (dragged.length) {
        spent = findFlags(participants, mover.basicInfo.id, 'dragFree').length
            ? cost
            : cost * 2;

        if (spent > budget)
            throw ruleErrorOf(
                'action_rejected',
                actionReason('dragNoMovement')
            );
    }

    const moved = {
        ...current,
        battleData: {
            ...current.battleData,
            position: destination,
            movementUsed: (mover.battleData.movementUsed ?? 0) + spent,
        },
    };

    let after = replaceParticipant(base, moved);

    for (const { id, cell } of dragged) {
        const t = findParticipant(after, id);

        if (t)
            after = replaceParticipant(after, {
                ...t,
                battleData: { ...t.battleData, position: cell },
            });
    }

    return {
        participants: after,
        moved,
        destination,
        spent,
        messages,
        events,
        sceneState: opportunity?.sceneState ?? input.sceneState,
    };
}
