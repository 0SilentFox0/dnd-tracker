import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    battlePlanSchema,
    type PlanUpdateBody,
} from '@/lib/schemas/battle/plan';
import { removeUnreferencedBackgrounds } from '@/lib/server/battle-maps/background-cleanup';
import { assertUnchanged } from '@/lib/server/content/assert-unchanged';
import { ContentError } from '@/lib/server/content/errors';
import { resolveMapBackgroundForPersistence } from '@/lib/supabase/storage/battle-map-storage';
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
import { hasDamageType } from '@/lib/utils/rules/systems/damage-types';
import {
    EMPTY_PLAN_STATE,
    type PlanAction,
    type PlanTrigger,
} from '@/types/battle/plan';

const hazardTypes = (triggers: readonly PlanTrigger[] | undefined) =>
    (triggers ?? []).flatMap((t) =>
        t.actions.flatMap((a) =>
            a.type === 'terrain' && a.damage ? [a.damage.type] : []
        )
    );

const backgroundUrls = (triggers: readonly PlanTrigger[] | undefined) =>
    (triggers ?? []).flatMap((t) =>
        t.actions.flatMap((a) => (a.type === 'background' ? [a.url] : []))
    );

export function createPlanUpdateMutation(campaignId: string) {
    return async function planUpdateMutation(
        ctx: BattleMutationContext,
        body: PlanUpdateBody
    ): Promise<MutationResult> {
        const triggers = body.triggers;

        assertUnchanged(
            body._base,
            { triggers },
            { triggers: ctx.meta.plan?.triggers ?? [] }
        );

        const issues = planRefIssues(
            triggers,
            rosterOf(ctx.scene.status, {
                participants: ctx.participants,
                pending: ctx.pending,
                setup: ctx.meta.setup,
            }),
            ctx.meta.plan
        );

        if (issues.length > 0)
            throw new BattleOperationError(
                400,
                API_ERRORS.BATTLE_PLAN_INVALID_REF,
                issues
            );

        const kept = new Set(hazardTypes(ctx.meta.plan?.triggers));

        if (
            hazardTypes(triggers).some(
                (type) =>
                    !kept.has(type) &&
                    !hasDamageType(ctx.meta.rules.system, type)
            )
        )
            throw new BattleOperationError(422, API_ERRORS.INVALID_BODY);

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

        const plan =
            stored.length === 0
                ? null
                : {
                      triggers: stored,
                      state: prunePlanState(
                          ctx.meta.plan?.state ?? EMPTY_PLAN_STATE,
                          stored
                      ),
                  };

        if (plan && !battlePlanSchema.safeParse(plan).success)
            throw new BattleOperationError(400, API_ERRORS.INVALID_BODY);

        return {
            participants: ctx.participants,
            pending: ctx.pending,
            events: [],
            scene: { plan },
            afterSave: async () => {
                const kept = new Set(backgroundUrls(stored));

                const released = backgroundUrls(ctx.meta.plan?.triggers).filter(
                    (url) => !kept.has(url)
                );

                if (released.length)
                    await removeUnreferencedBackgrounds(campaignId, released);
            },
        };
    };
}
