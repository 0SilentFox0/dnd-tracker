import { applyEventEnds } from './event-ends';
import { rollInitialSaves } from './initial-save';
import {
    findParticipant,
    inPlay,
    isActive,
    replaceParticipant,
    resolvedAbilitiesOf,
    updateParticipant,
} from './participants';
import { resolveTargetIds } from './targets';
import type {
    AbilityRunContext,
    AbilityRunResult,
    Downed,
    SummonRequest,
} from './types';
import { recordUse, resetUsage, withinLimits } from './usage';

import { textRef } from '@/lib/i18n/text-ref';
import { restoreCharm } from '@/lib/utils/abilities/engine/effects/charm';
import { hasCreatureTypeCondition } from '@/lib/utils/abilities/registry/condition-needs';
import {
    conditionEventForTarget,
    evaluateCondition,
} from '@/lib/utils/abilities/registry/conditions';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import { isEffectInSystem } from '@/lib/utils/abilities/registry/effects/ownership';
import { SYSTEM_EFFECT_OWNERSHIP } from '@/lib/utils/abilities/registry/effects/system-rows';
import { triggerMatches } from '@/lib/utils/abilities/registry/triggers';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { installDownedResolver } from '@/lib/utils/battle/damage/downed-resolver';
import { adjacencyOf } from '@/lib/utils/battle/grid/adjacency';
import { trackSwallowDamage } from '@/lib/utils/battle/participant/swallow';
import { emittersFor } from '@/lib/utils/battle/vision/light-sources';
import type { AbilityEvent, ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

function consumeGrant(
    ps: BattleParticipant[],
    ownerId: string,
    abilityKey: string
): BattleParticipant[] {
    return updateParticipant(
        ps,
        ownerId,
        (p) =>
            removeEffects(
                p,
                (e) =>
                    !!e.granted?.consumeOnUse &&
                    e.granted.abilities.some((a) => a.key === abilityKey)
            ).participant
    );
}

function applyUsageResets(
    ps: BattleParticipant[],
    event: AbilityEvent
): BattleParticipant[] {
    if (event.type === 'roundStart')
        return ps.map((p) => resetUsage(p, 'round'));

    if (event.type === 'turnStart')
        return updateParticipant(ps, event.actorId, (p) =>
            resetUsage(p, 'turn')
        );

    return ps;
}

function canAct(owner: BattleParticipant, event: AbilityEvent): boolean {
    return (
        inPlay(owner) ||
        (event.type === 'lethalDamage' && event.targetId === owner.basicInfo.id)
    );
}

const ACT_EVENTS: ReadonlySet<AbilityEvent['type']> = new Set([
    'spellCast',
    'attack',
    'hit',
    'damageTaken',
]);

const grantedByThisAct = (
    { grantedBy }: ResolvedAbility,
    event: AbilityEvent,
    { ownCasts }: AbilityRunContext
): boolean =>
    !!grantedBy?.castId &&
    !!ownCasts?.includes(grantedBy.castId) &&
    ACT_EVENTS.has(event.type);

const answers = (
    ability: ResolvedAbility,
    event: AbilityEvent,
    owner: BattleParticipant,
    ps: BattleParticipant[],
    ctx: AbilityRunContext
): boolean =>
    !grantedByThisAct(ability, event, ctx) &&
    triggerMatches(ability.trigger, event, owner, ps);

// A self-targeted effect must test the creature type of the event's target, not the owner's own
function perTargetEvent(
    event: AbilityEvent,
    id: string,
    ownerId: string
): AbilityEvent {
    const targeted =
        'targetIds' in event
            ? event.targetIds
            : 'targetId' in event
              ? [event.targetId]
              : null;

    return id === ownerId && targeted?.length && !targeted.includes(ownerId)
        ? event
        : conditionEventForTarget(event, id);
}

interface RunState {
    ps: BattleParticipant[];
    messages: LogLine[];
    actionModifiers: Record<string, StaticEffect[]>;
    fired: string[];
    downed: Downed[];
    summons: SummonRequest[];
}

const newState = (ps: BattleParticipant[]): RunState => ({
    ps,
    messages: [],
    actionModifiers: {},
    fired: [],
    downed: [],
    summons: [],
});

function mergeModifiers(
    into: Record<string, StaticEffect[]>,
    from: Record<string, StaticEffect[]>
): void {
    for (const [id, list] of Object.entries(from))
        (into[id] ??= []).push(...list);
}

interface AbilityScope {
    ability: ResolvedAbility;
    owner: BattleParticipant;
    ownerId: string;
    event: AbilityEvent;
    ps: BattleParticipant[];
    ctx: AbilityRunContext;
}

/** True without a condition; `seen` is the event the condition looks at */
const conditionHolds = (
    { ability, owner, ps, ctx }: AbilityScope,
    seen: AbilityEvent
): boolean =>
    !ability.condition ||
    evaluateCondition(ability.condition, {
        owner,
        event: seen,
        participants: ps,
        sourceId: ability.source.id,
        grantSourceId: ability.grantedBy?.casterId,
        adjacent: adjacencyOf(ctx.map),
        ...lightContext(ability.condition, ps, ctx),
    });

/** The effects of the ability that exist in this system, each with the targets it would reach now */
function plannedEffects(scope: AbilityScope, perTarget: boolean) {
    const { ability, ownerId, event, ps, ctx } = scope;

    return ability.effects
        .map((effect, effectIndex) => ({ effect, effectIndex }))
        .filter(({ effect }) =>
            isEffectInSystem(effect, ctx.rules.system, SYSTEM_EFFECT_OWNERSHIP)
        )
        .map(({ effect, effectIndex }) => ({
            effect,
            effectIndex,
            targetIds: resolveTargetIds(
                'target' in effect ? effect.target : undefined,
                ownerId,
                event,
                ps,
                { ...ctx, ability }
            ).filter(
                (id) =>
                    !perTarget ||
                    conditionHolds(scope, perTargetEvent(event, id, ownerId))
            ),
        }));
}

function runOwnerAbilities(
    state: RunState,
    ownerId: string,
    abilities: readonly ResolvedAbility[],
    event: AbilityEvent,
    ctx: AbilityRunContext
): void {
    const { messages, actionModifiers, fired, downed, summons } = state;

    let ps = state.ps;

    const fireFollowUps = (followUps: readonly AbilityEvent[]): void => {
        if ((ctx.depth ?? 0) !== 0) return;

        for (const followUp of followUps) {
            const nested = runAbilities(ps, followUp, { ...ctx, depth: 1 });

            ps = nested.participants;
            messages.push(...nested.messages);
            summons.push(...nested.summons);
            downed.push(...(nested.downed ?? []));
            mergeModifiers(actionModifiers, nested.actionModifiers);
        }
    };

    const start = findParticipant(ps, ownerId);

    const wasDown = event.type === 'lethalDamage' && !!start && !inPlay(start);

    for (const ability of abilities) {
        const owner = findParticipant(ps, ownerId);

        if (!owner || !canAct(owner, event)) break;

        // first survive ability wins: later ones must not fire once the owner is back up
        if (wasDown && inPlay(owner)) break;

        if (
            (event.type === 'bonusAction' || event.type === 'action') &&
            ability.key !== event.abilityKey
        )
            continue;

        if (!answers(ability, event, owner, ps, ctx)) continue;

        const perTarget = hasCreatureTypeCondition(ability.condition);

        const scope = { ability, owner, ownerId, event, ps, ctx };

        if (!perTarget && !conditionHolds(scope, event)) continue;

        const effects = plannedEffects(scope, perTarget);

        if (effects.length === 0 && ability.effects.length > 0) continue;

        if (perTarget && !effects.some(({ targetIds }) => targetIds.length > 0))
            continue;

        if (!withinLimits(owner, ability, ctx.round)) continue;

        if (
            ability.limits?.chance !== undefined &&
            ctx.rng() * 100 >= ability.limits.chance
        ) {
            if ('actorId' in event && event.actorId === ownerId)
                messages.push(
                    textRef('abilityText.log.chanceMissed', {
                        ability: ability.name,
                        chance: ability.limits.chance,
                    })
                );

            continue;
        }

        ps = updateParticipant(ps, ownerId, (p) =>
            recordUse(p, ability.key, ctx.round, ability.limits?.pool)
        );
        fired.push(ability.key);

        let failed: Set<string> | null = null;

        if (ability.save) {
            const saved = rollInitialSaves(
                ability,
                ownerId,
                effects.flatMap(({ targetIds }) => targetIds),
                ps,
                ctx
            );

            failed = saved.failed;
            ps = saved.participants;
            messages.push(...saved.messages);
            fireFollowUps(saved.events);
        }

        for (const { effectIndex, effect, targetIds: filteredIds } of effects) {
            const resolvedIds = perTarget
                ? filteredIds
                : resolveTargetIds(
                      'target' in effect ? effect.target : undefined,
                      ownerId,
                      event,
                      ps,
                      { ...ctx, ability }
                  );

            const targetIds = failed
                ? resolvedIds.filter((id) => id === ownerId || failed.has(id))
                : resolvedIds;

            const r = applyEffect({
                participants: ps,
                ability,
                effectIndex,
                ownerId,
                effect,
                targetIds,
                event,
                ctx,
            });

            ps = r.participants;
            messages.push(
                ...r.messages.map((m) =>
                    ability.limits?.chance !== undefined
                        ? textRef('abilityText.log.withChance', {
                              text: m,
                              chance: ability.limits.chance,
                          })
                        : m
                )
            );

            for (const m of r.actionModifiers ?? [])
                (actionModifiers[m.participantId] ??= []).push(m.effect);

            downed.push(...(r.downed ?? []));
            summons.push(...(r.summons ?? []));

            fireFollowUps(r.events ?? []);
        }

        if (ability.source.type === 'effect')
            ps = consumeGrant(ps, ownerId, ability.key);
    }

    state.ps = ps;
}

function finishRun(state: RunState, ctx: AbilityRunContext): AbilityRunResult {
    let ps = state.ps;

    const { messages, summons } = state;

    if ((ctx.depth ?? 0) === 0) {
        for (const d of state.downed) {
            const r = resolveDowned(ps, d, { ...ctx, depth: 1 });

            ps = r.participants;
            messages.push(...r.messages);
            summons.push(...r.summons);
        }
    }

    return {
        participants: ps,
        messages,
        actionModifiers: state.actionModifiers,
        fired: state.fired,
        summons,
        ...((ctx.depth ?? 0) > 0 &&
            state.downed.length > 0 && { downed: state.downed }),
    };
}

/** Runs an explicit ability list for one owner (abilities that are no longer on the participant). */
export function runAbilityList(
    participants: BattleParticipant[],
    ownerId: string,
    abilities: readonly ResolvedAbility[],
    event: AbilityEvent,
    ctx: AbilityRunContext
): AbilityRunResult {
    const state = newState(participants);

    runOwnerAbilities(state, ownerId, abilities, event, ctx);

    return finishRun(state, ctx);
}

export function runAbilities(
    participants: BattleParticipant[],
    event: AbilityEvent,
    ctx: AbilityRunContext
): AbilityRunResult {
    const ended = applyEventEnds(
        applyUsageResets(trackSwallowDamage(participants, event), event),
        event
    );

    const state = newState(ended.participants);

    state.messages.push(...ended.messages);

    for (const start of participants) {
        const ownerId = start.basicInfo.id;

        runOwnerAbilities(
            state,
            ownerId,
            resolvedAbilitiesOf(findParticipant(state.ps, ownerId) ?? start),
            event,
            ctx
        );
    }

    return finishRun(state, ctx);
}

export function resolveDowned(
    participants: BattleParticipant[],
    downed: Downed,
    ctx: AbilityRunContext,
    opts: { allowSurvive?: boolean } = {}
): {
    participants: BattleParticipant[];
    messages: LogLine[];
    survived: boolean;
    summons: SummonRequest[];
} {
    const victim = findParticipant(participants, downed.victimId);

    if (!victim || isActive(victim))
        return { participants, messages: [], survived: true, summons: [] };

    const deep = { ...ctx, depth: 1 };

    let ps = replaceParticipant(participants, restoreCharm(victim));

    const messages: LogLine[] = [];

    const summons: SummonRequest[] = [];

    if (opts.allowSurvive !== false) {
        const lethal = runAbilities(
            ps,
            {
                type: 'lethalDamage',
                actorId: downed.actorId,
                targetId: downed.victimId,
            },
            deep
        );

        ps = lethal.participants;
        messages.push(...lethal.messages);
        summons.push(...lethal.summons);

        const after = findParticipant(ps, downed.victimId);

        if (after && isActive(after))
            return { participants: ps, messages, survived: true, summons };
    }

    const kill = runAbilities(
        ps,
        { type: 'kill', actorId: downed.actorId, targetId: downed.victimId },
        deep
    );

    return {
        participants: kill.participants,
        messages: [...messages, ...kill.messages],
        survived: false,
        summons: [...summons, ...kill.summons],
    };
}

installDownedResolver(resolveDowned);

function lightContext(
    condition: unknown,
    ps: BattleParticipant[],
    ctx: Pick<AbilityRunContext, 'map' | 'rules'>
) {
    const { emitters } = emittersFor(condition, ps, ctx.map);

    return emitters ? { map: ctx.map, rules: ctx.rules, emitters } : {};
}
