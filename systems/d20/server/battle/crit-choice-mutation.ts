import { API_ERRORS } from '@/lib/constants/api-errors';
import type { AttackBody } from '@/lib/server/systems/kit';
import type { BattleOperationDeps } from '@/lib/server/systems/types';
import {
    BattleAccessError,
    type BattleMutationContext,
    BattleRuleError,
    critPendingOf,
    dmEvent,
    type MutationResult,
    textRef,
} from '@/lib/utils/battle/kit';
import { critCatalogOf } from '@/lib/utils/systems-kit/battle';
import type { CritChoiceBody } from '@/lib/utils/systems-kit/schemas';
import type { SpellRequestData } from '@/lib/utils/systems-kit/schemas';

export type CritChoiceDeps = Pick<BattleOperationDeps, 'attack' | 'spell'>;

export function createCritChoiceMutation(deps: CritChoiceDeps) {
    return async (
        ctx: BattleMutationContext,
        body: CritChoiceBody
    ): Promise<MutationResult> => {
        const pending = critPendingOf(ctx.scene.pendingChoice);

        if (!pending)
            throw new BattleRuleError(
                'action_rejected',
                API_ERRORS.CRIT_CHOICE_NONE
            );

        const riders = pending.shown.riders ?? [];

        const holdersControlled =
            riders.length > 0 &&
            riders.every(
                (r) =>
                    ctx.participants.find((p) => p.basicInfo.id === r.holderId)
                        ?.basicInfo.controlledBy === ctx.userId
            );

        if (
            !ctx.isDM &&
            !(pending.shown.triggers.length === 0 && holdersControlled)
        )
            throw new BattleAccessError(403, API_ERRORS.FORBIDDEN);

        if ('cancel' in body) {
            if (!ctx.isDM)
                throw new BattleAccessError(403, API_ERRORS.FORBIDDEN);

            return {
                participants: ctx.participants,
                pending: ctx.pending,
                events: [
                    dmEvent(ctx.scene.round, textRef('battleLog.dm.cancelled')),
                ],
                scene: { pendingChoice: null },
            };
        }

        const triggers = new Map(pending.shown.triggers.map((t) => [t.key, t]));

        const keys = Object.keys(body.choices);

        if (
            keys.length !== triggers.size ||
            keys.some((k) => !triggers.has(k))
        ) {
            throw new BattleRuleError(
                'action_rejected',
                API_ERRORS.CRIT_CHOICE_INCOMPLETE
            );
        }

        const offered = new Set(riders.map((r) => r.key));

        const riderKeys = Object.keys(body.riders ?? {});

        if (riderKeys.some((k) => !offered.has(k))) {
            throw new BattleRuleError(
                'action_rejected',
                API_ERRORS.CRIT_CHOICE_INCOMPLETE
            );
        }

        const catalog = critCatalogOf(ctx.meta.rules);

        const choices: Record<string, number> = {};

        for (const [key, choice] of Object.entries(body.choices)) {
            if (choice === 'random') continue;

            const trigger = triggers.get(key)!;

            if (
                !catalog
                    ?.effects(trigger.source, trigger.kind)
                    .some((e) => e.id === choice)
            )
                throw new BattleRuleError(
                    'action_rejected',
                    API_ERRORS.CRIT_EFFECT_UNKNOWN
                );

            choices[key] = choice;
        }

        const { hidden } = pending;

        const resume = {
            seed: hidden.seed,
            choices,
            riderChoices: body.riders ?? {},
            reactionChoices: hidden.reactionChoices,
        };

        const requester = { ...ctx, userId: hidden.userId, isDM: hidden.isDM };

        return pending.shown.action === 'attack'
            ? deps.attack(requester, hidden.request as AttackBody, resume, {
                  serverRolls: hidden.serverRolls,
              })
            : deps.spell(
                  requester,
                  hidden.request as SpellRequestData,
                  resume,
                  {
                      serverRolls: hidden.serverRolls,
                  }
              );
    };
}
