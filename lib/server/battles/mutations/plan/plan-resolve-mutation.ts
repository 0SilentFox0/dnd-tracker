import { API_ERRORS } from '@/lib/constants/api-errors';
import { textRef } from '@/lib/i18n/translate/text-ref';
import type { PlanResolveBody } from '@/lib/schemas/battle/plan';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { applyPlanAction } from '@/lib/utils/battle/plan';
import { BattleAccessError, dmEvent } from '@/lib/utils/battle/store';
import { rngOf } from '@/lib/utils/common/rng';
import type { BattleAudioCommand } from '@/types/media/audio';

export function planResolveMutation(
    ctx: BattleMutationContext,
    body: PlanResolveBody
): MutationResult {
    const plan = ctx.meta.plan;

    const item = plan?.state.pending.find((p) => p.id === body.itemId);

    if (!plan || !item)
        throw new BattleAccessError(404, API_ERRORS.BATTLE_PLAN_ITEM_NOT_FOUND);

    const trigger = plan.triggers.find((t) => t.id === item.triggerId);

    const picked = !trigger
        ? []
        : body.apply === 'all'
          ? trigger.actions.map((_, i) => i)
          : body.apply === 'none'
            ? []
            : [...new Set(body.apply)]
                  .filter((i) => i < trigger.actions.length)
                  .sort((a, b) => a - b);

    const nextPlan = {
        ...plan,
        state: {
            ...plan.state,
            pending: plan.state.pending.filter((p) => p.id !== item.id),
        },
    };

    let result: MutationResult = {
        participants: ctx.participants,
        pending: ctx.pending,
        events: [],
        scene: { plan: nextPlan },
    };

    let audio: BattleAudioCommand | undefined;

    if (trigger && picked.length > 0) {
        const planCtx = {
            round: ctx.scene.round,
            turnIndex: ctx.scene.turnIndex,
            map: ctx.meta.map,
            rules: ctx.meta.rules,
            rng: rngOf(ctx),
            seq: ctx.scene.eventSeq + 1,
            newId: () => crypto.randomUUID(),
        };

        for (const index of picked) {
            const out = applyPlanAction(result, trigger.actions[index], planCtx);

            result = out.result;

            if (out.effects.audio) audio = out.effects.audio;
        }
    }

    if (trigger) {
        const key = picked.length > 0 ? 'planApplied' : 'planDeclined';

        result = {
            ...result,
            events: [
                ...result.events,
                dmEvent(
                    ctx.scene.round,
                    textRef(`battleLog.dm.${key}`, { label: trigger.label }),
                    undefined,
                    undefined,
                    undefined,
                    { dmOnly: true }
                ),
            ],
        };
    }

    return audio ? { ...result, planAudio: audio } : result;
}
