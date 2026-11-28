import type { BattleParticipant } from '@/types/battle';
import type { BattlePlan, PlanAction, PlanTrigger, Who } from '@/types/battle-plan';

export const SLOT_PREFIX = 'slot:';

export const slotRef = (sourceId: string, instance: number) =>
    `${SLOT_PREFIX}${sourceId}:${instance}`;

const slotOfParticipant = (p: BattleParticipant) =>
    slotRef(p.basicInfo.sourceId, p.basicInfo.instanceNumber ?? 0);

export function mapTriggerRefs(
    trigger: PlanTrigger,
    map: (ref: string) => string | null
): { trigger: PlanTrigger; unresolved: boolean } {
    let unresolved = false;

    const one = (ref: string): string => {
        const next = map(ref);

        if (next === null) {
            unresolved = true;

            return ref;
        }

        return next;
    };

    const who = (w: Who): Who =>
        w !== 'any' && 'participantId' in w
            ? { participantId: one(w.participantId) }
            : w;

    const when = ((): PlanTrigger['when'] => {
        const e = trigger.when;

        if (e.type === 'turnStart')
            return { ...e, participantId: one(e.participantId) };

        if (e.type === 'hpCrossBelow' || e.type === 'down' || e.type === 'dead')
            return { ...e, who: who(e.who) };

        return e;
    })();

    const conditions = trigger.conditions.map((c) => {
        if (c.type === 'alive') return { ...c, participantId: one(c.participantId) };

        if (c.type === 'hpBelow' || c.type === 'hpAbove')
            return { ...c, who: who(c.who) };

        return c;
    });

    const actions = trigger.actions.map(
        (a): PlanAction =>
            a.type === 'revealReserve'
                ? { ...a, participantIds: a.participantIds.map(one) }
                : a
    );

    return { trigger: { ...trigger, when, conditions, actions }, unresolved };
}

/** Rewrites slot refs to runtime ids on battle start; a trigger with a missing slot is disabled. */
export function bindPlanRefs(
    plan: BattlePlan,
    participants: BattleParticipant[]
): { plan: BattlePlan; unbound: string[] } {
    const bySlot = new Map(
        participants.map((p) => [slotOfParticipant(p), p.basicInfo.id])
    );

    const ids = new Set(participants.map((p) => p.basicInfo.id));

    const unbound: string[] = [];

    const triggers = plan.triggers.map((t) => {
        const { trigger, unresolved } = mapTriggerRefs(t, (ref) =>
            ref.startsWith(SLOT_PREFIX)
                ? (bySlot.get(ref) ?? null)
                : ids.has(ref)
                  ? ref
                  : null
        );

        if (!unresolved) return trigger;

        unbound.push(t.id);

        return { ...t, enabled: false };
    });

    return { plan: { ...plan, triggers }, unbound };
}

/** Reset: runtime ids go back to slot refs and the run state is cleared. */
export function unbindPlanRefs(
    plan: BattlePlan,
    participants: BattleParticipant[]
): BattlePlan {
    const byId = new Map(
        participants.map((p) => [p.basicInfo.id, slotOfParticipant(p)])
    );

    return {
        triggers: plan.triggers.map(
            (t) => mapTriggerRefs(t, (ref) => byId.get(ref) ?? ref).trigger
        ),
        state: { fired: {}, pending: [] },
    };
}
