import { textRef } from '@/lib/i18n/translate/text-ref';
import type {
    AbilityRunContext,
    AbilityRunResult,
    Downed,
    SummonRequest,
} from '@/lib/utils/abilities/engine/core/types';
import type { EffectApplyResult } from '@/lib/utils/abilities/registry/effects/types';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import type { AbilityEvent, ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

export interface RunState {
    ps: BattleParticipant[];
    messages: LogLine[];
    actionModifiers: Record<string, StaticEffect[]>;
    fired: string[];
    downed: Downed[];
    summons: SummonRequest[];
}

export const newState = (ps: BattleParticipant[]): RunState => ({
    ps,
    messages: [],
    actionModifiers: {},
    fired: [],
    downed: [],
    summons: [],
});

type Run = (
    ps: BattleParticipant[],
    event: AbilityEvent,
    ctx: AbilityRunContext
) => AbilityRunResult;

/** Follow-up events are fired by the depth-0 run only */
export function fireFollowUps(
    state: RunState,
    followUps: readonly AbilityEvent[],
    ctx: AbilityRunContext,
    run: Run
): void {
    if ((ctx.depth ?? 0) !== 0) return;

    for (const followUp of followUps) {
        const nested = run(state.ps, followUp, { ...ctx, depth: 1 });

        state.ps = nested.participants;
        state.messages.push(...nested.messages);
        state.summons.push(...nested.summons);
        state.downed.push(...(nested.downed ?? []));

        for (const [id, list] of Object.entries(nested.actionModifiers))
            (state.actionModifiers[id] ??= []).push(...list);
    }
}

export function absorbEffect(
    state: RunState,
    r: EffectApplyResult,
    ability: ResolvedAbility | undefined,
    ctx: AbilityRunContext,
    run: Run
): void {
    const chance = ability?.limits?.chance;

    state.ps = r.participants;
    state.messages.push(
        ...r.messages.map((m) =>
            chance !== undefined
                ? textRef('abilityText.log.withChance', { text: m, chance })
                : m
        )
    );

    for (const m of r.actionModifiers ?? [])
        (state.actionModifiers[m.participantId] ??= []).push(m.effect);

    state.downed.push(...(r.downed ?? []));
    state.summons.push(...(r.summons ?? []));

    fireFollowUps(state, r.events ?? [], ctx, run);
    fireFollowUps(
        state,
        r.checkEvents ?? [],
        { ...ctx, inCheckBranch: true },
        run
    );
}
