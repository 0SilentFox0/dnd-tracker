import { mapTriggerRefs, slotRef } from './bind';

import { BattleStatus, ParticipantSourceType } from '@/lib/constants/battle';
import { isReserved, isReservedSlot } from '@/lib/utils/battle/participant/presence/reserve';
import { instancesAbove } from '@/lib/utils/battle/participant/presence/setup-instances';
import type {
    BattleParticipant,
    BattlePreparationParticipant,
} from '@/types/battle';
import type { BattlePlan, PlanTrigger, Who } from '@/types/battle/plan';

export type PlanRoster = { refs: Set<string>; reserve: Set<string> };

export function rosterOf(
    status: BattleStatus,
    scene: {
        participants: BattleParticipant[];
        pending: BattleParticipant[];
        setup: BattlePreparationParticipant[];
    }
): PlanRoster {
    const refs = new Set<string>();

    const reserve = new Set<string>();

    if (status === BattleStatus.PREPARED) {
        const above = instancesAbove(scene.setup);

        for (const [row, entry] of scene.setup.entries()) {
            const isUnit = entry.type !== ParticipantSourceType.CHARACTER;

            const count = isUnit ? entry.quantity || 1 : 1;

            for (let i = 0; i < count; i++) {
                const ref = slotRef(entry.id, isUnit ? above[row] + i + 1 : 0);

                refs.add(ref);

                if (isReservedSlot({ quantity: count, reserved: entry.reserved }, i))
                    reserve.add(ref);
            }
        }

        return { refs, reserve };
    }

    for (const p of scene.participants) refs.add(p.basicInfo.id);

    for (const p of scene.pending) {
        refs.add(p.basicInfo.id);

        if (isReserved(p)) reserve.add(p.basicInfo.id);
    }

    return { refs, reserve };
}

export type PlanRefIssue = { path: (string | number)[]; ref: string };

/** Refs already stored are tolerated, and so are spent one-shot triggers; only new refs must resolve. */
export function planRefIssues(
    triggers: PlanTrigger[],
    roster: PlanRoster,
    stored?: BattlePlan | null
): PlanRefIssue[] {
    const issues: PlanRefIssue[] = [];

    const known = new Set<string>();

    for (const t of stored?.triggers ?? [])
        mapTriggerRefs(t, (ref) => {
            known.add(ref);

            return ref;
        });

    const spent = (t: PlanTrigger) =>
        !t.repeat && (stored?.state.fired[t.id] ?? 0) > 0;

    const check = (path: (string | number)[], ref: string, pool = roster.refs) => {
        if (!pool.has(ref) && !known.has(ref)) issues.push({ path, ref });
    };

    const checkWho = (path: (string | number)[], who: Who) => {
        if (who !== 'any' && 'participantId' in who)
            check([...path, 'who', 'participantId'], who.participantId);
    };

    triggers.forEach((t, ti) => {
        if (spent(t)) return;

        const base = ['triggers', ti];

        const e = t.when;

        if (e.type === 'turnStart')
            check([...base, 'when', 'participantId'], e.participantId);

        if (e.type === 'hpCrossBelow' || e.type === 'down' || e.type === 'dead')
            checkWho([...base, 'when'], e.who);

        t.conditions.forEach((c, ci) => {
            const path = [...base, 'conditions', ci];

            if (c.type === 'alive') check([...path, 'participantId'], c.participantId);

            if (c.type === 'hpBelow' || c.type === 'hpAbove') checkWho(path, c.who);
        });

        t.actions.forEach((a, ai) => {
            if (a.type !== 'revealReserve') return;

            a.participantIds.forEach((id, k) =>
                check([...base, 'actions', ai, 'participantIds', k], id, roster.reserve)
            );
        });
    });

    return issues;
}

export function prunePlanState(
    state: BattlePlan['state'],
    triggers: PlanTrigger[]
): BattlePlan['state'] {
    const ids = new Set(triggers.map((t) => t.id));

    return {
        fired: Object.fromEntries(
            Object.entries(state.fired).filter(([id]) => ids.has(id))
        ),
        pending: state.pending.filter((item) => ids.has(item.triggerId)),
    };
}
