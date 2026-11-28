import { API_ERRORS } from '@/lib/constants/api-errors';
import type { PlanUpdateBody } from '@/lib/schemas/battle-plan';
import { ContentError } from '@/lib/server/content/errors';
import { resolveMapBackgroundForPersistence } from '@/lib/supabase/battle-map-storage';
import {
    type BattleMutationContext,
    BattleOperationError,
    type MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import {
    planRefIssues,
    prunePlanState,
    rosterOf,
} from '@/lib/utils/battle/plan/validate';
import {
    EMPTY_PLAN_STATE,
    type PlanAction,
    type PlanTrigger,
} from '@/types/battle-plan';

export function createPlanUpdateMutation(campaignId: string) {
    return async function planUpdateMutation(
        ctx: BattleMutationContext,
        body: PlanUpdateBody
    ): Promise<MutationResult> {
        const triggers = body.triggers as unknown as PlanTrigger[];

        const issues = planRefIssues(
            triggers,
            rosterOf(ctx.scene.status, {
                participants: ctx.participants,
                pending: ctx.pending,
                setup: ctx.meta.setup,
            })
        );

        if (issues.length > 0)
            throw new BattleOperationError(
                400,
                API_ERRORS.BATTLE_PLAN_INVALID_REF,
                issues
            );

        const stored: PlanTrigger[] = [];

        for (const trigger of triggers) {
            const actions: PlanAction[] = [];

            for (const action of trigger.actions) {
                if (action.type !== 'background') {
                    actions.push(action);
                    continue;
                }

                const resolved = await resolveMapBackgroundForPersistence(
                    action.url,
                    { campaignId }
                );

                if (!resolved.ok) throw new ContentError(resolved.message, 400);

                actions.push({
                    ...action,
                    url: resolved.background ?? action.url,
                });
            }

            stored.push({ ...trigger, actions });
        }

        return {
            participants: ctx.participants,
            pending: ctx.pending,
            events: [],
            scene: {
                plan:
                    stored.length === 0
                        ? null
                        : {
                              triggers: stored,
                              state: prunePlanState(
                                  ctx.meta.plan?.state ?? EMPTY_PLAN_STATE,
                                  stored
                              ),
                          },
            },
        };
    };
}
