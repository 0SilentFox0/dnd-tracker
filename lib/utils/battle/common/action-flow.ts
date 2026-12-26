import {
    findParticipant,
    isActive,
    replaceParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import {
    resolveDowned,
    runAbilities,
} from '@/lib/utils/abilities/engine/core/run-abilities';
import type {
    AbilityRunContext,
    AbilityRunResult,
    SummonRequest,
} from '@/lib/utils/abilities/engine/core/types';
import { emitAndSettle } from '@/lib/utils/battle/common/emit-events';
import {
    applyDamageConsequences,
    type DamageConsequencesResult,
} from '@/lib/utils/battle/damage/consequences';
import { damageEvents } from '@/lib/utils/battle/damage/damage-events';
import { markGuardedDamage } from '@/lib/utils/battle/damage/regen-guard';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';
import type { LogLine } from '@/types/text';

export interface ActionFlow {
    ps: BattleParticipant[];
    messages: LogLine[];
    summons: SummonRequest[];
    ctx: AbilityRunContext;
    sceneState?: SystemSlot;
    /** Already killed by the damage itself: `settleDowned` must not kill them again */
    killed?: Set<string>;
}

export function getP(flow: ActionFlow, id: string): BattleParticipant {
    const p = findParticipant(flow.ps, id);

    if (!p) throw new Error(`participant ${id} missing from action flow`);

    return p;
}

export function put(flow: ActionFlow, p: BattleParticipant): void {
    flow.ps = replaceParticipant(flow.ps, p);
}

export function fire(flow: ActionFlow, event: AbilityEvent): AbilityRunResult {
    const r = runAbilities(flow.ps, event, flow.ctx);

    flow.ps = r.participants;
    flow.messages.push(...r.messages);
    flow.summons.push(...r.summons);

    return r;
}

/** Fires an event only at depth 0; the nested run gets depth + 1 and its kills are settled. */
export function fireNested(flow: ActionFlow, event: AbilityEvent | null): void {
    const r = emitAndSettle(flow.ps, event, flow.ctx);

    if (!r) return;

    flow.ps = r.participants;
    flow.messages.push(...r.messages);
    flow.summons.push(...r.summons);
}

/** Several damage types = one mixed hit: `amount` is its total */
export function applyFlowDamage(
    flow: ActionFlow,
    before: BattleParticipant,
    amount: number,
    crit?: boolean,
    location?: string,
    damageTypes?: string | readonly string[],
    actorId: string | null = null,
    guardSettled = false
): DamageConsequencesResult['guard'] {
    if (amount <= 0) return;

    const types =
        typeof damageTypes === 'string' ? [damageTypes] : (damageTypes ?? []);

    const [damageType, ...others] = types;

    for (const type of others)
        put(flow, markGuardedDamage(getP(flow, before.basicInfo.id), type));

    const after = getP(flow, before.basicInfo.id);

    const r = applyDamageConsequences({
        before,
        after,
        amount,
        damageType,
        crit,
        rules: flow.ctx.rules,
        rng: flow.ctx.rng,
        participants: flow.ps,
        location,
        round: flow.ctx.round,
        rider: flow.ctx.crit?.rider,
        map: flow.ctx.map,
        guardSettled,
        actorId,
    });

    flow.ps = r.participants;
    flow.messages.push(...r.messages);
    flow.summons.push(...(r.summons ?? []));

    if (r.guard?.killed) (flow.killed ??= new Set()).add(r.guard.id);

    const events = damageEvents({ before, after }, r, {
        actorId,
        damageType,
        ...(others.length > 0 && { damageTypes: types }),
    });

    for (const event of events) fireNested(flow, event);

    const dealt =
        events.find(
            (e): e is Extract<AbilityEvent, { type: 'damageTaken' }> =>
                e.type === 'damageTaken' && e.targetId === before.basicInfo.id
        )?.amount ?? 0;

    if (
        (flow.ctx.depth ?? 0) === 0 &&
        actorId &&
        actorId !== before.basicInfo.id &&
        dealt > 0
    )
        flow.ctx.crit?.react?.(flow, {
            on: 'damageTaken',
            attackerId: actorId,
            targetId: before.basicInfo.id,
            damage: dealt,
        });

    return r.guard;
}

export function settleDowned(
    flow: ActionFlow,
    victimId: string,
    actorId: string | null
): void {
    const victim = findParticipant(flow.ps, victimId);

    if (!victim || isActive(victim) || flow.killed?.has(victimId)) return;

    const r = resolveDowned(flow.ps, { victimId, actorId }, flow.ctx);

    flow.ps = r.participants;
    flow.messages.push(...r.messages);
    flow.summons.push(...r.summons);
}

export function appendHpChanges(
    action: BattleAction,
    before: BattleParticipant[],
    after: BattleParticipant[]
): void {
    const listed = new Set(action.hpChanges.map((c) => c.participantId));

    for (const p of after) {
        const prev = findParticipant(before, p.basicInfo.id);

        if (
            !prev ||
            listed.has(p.basicInfo.id) ||
            prev.combatStats.currentHp === p.combatStats.currentHp
        )
            continue;

        action.hpChanges.push({
            participantId: p.basicInfo.id,
            participantName: p.basicInfo.name,
            oldHp: prev.combatStats.currentHp,
            newHp: p.combatStats.currentHp,
            change: prev.combatStats.currentHp - p.combatStats.currentHp,
        });
    }
}
