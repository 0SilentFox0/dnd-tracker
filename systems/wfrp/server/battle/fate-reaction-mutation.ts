import { z } from 'zod';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import type { AttackBody } from '@/lib/server/systems/kit';
import type { BattleOperationDeps } from '@/lib/server/systems/types';
import {
    BattleAccessError,
    type BattleMutationContext,
    BattleRuleError,
    critPendingOf,
    type MutationResult,
} from '@/lib/utils/battle/kit';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';

export const fateReactionSchema = z.object({
    answers: boundedRecord(z.boolean(), LIST_LIMITS.targets, 120),
});

export type FateReactionBody = z.infer<typeof fateReactionSchema>;

export type FateReactionDeps = Pick<BattleOperationDeps, 'attack'>;

export function createFateReactionMutation(deps: FateReactionDeps) {
    return async (
        ctx: BattleMutationContext,
        body: FateReactionBody
    ): Promise<MutationResult> => {
        const pending = critPendingOf(ctx.scene.pendingChoice);

        const negations = pending?.shown.negations ?? [];

        if (!pending || negations.length === 0)
            throw new BattleRuleError(
                'action_rejected',
                WFRP_ERRORS.FATE_REACTION_NONE
            );

        const controlsAll = negations.every(
            (n) =>
                ctx.participants.find((p) => p.basicInfo.id === n.holderId)
                    ?.basicInfo.controlledBy === ctx.userId
        );

        if (!ctx.isDM && !controlsAll)
            throw new BattleAccessError(403, API_ERRORS.FORBIDDEN);

        const offered = new Set(negations.map((n) => n.key));

        const keys = Object.keys(body.answers);

        if (keys.length !== offered.size || keys.some((k) => !offered.has(k)))
            throw new BattleRuleError(
                'action_rejected',
                API_ERRORS.CRIT_CHOICE_INCOMPLETE
            );

        const { hidden } = pending;

        const requester = { ...ctx, userId: hidden.userId, isDM: hidden.isDM };

        return deps.attack(
            requester,
            hidden.request as AttackBody,
            {
                seed: hidden.seed,
                choices: {},
                riderChoices: {},
                negateChoices: body.answers,
                reactionChoices: hidden.reactionChoices,
            },
            { serverRolls: hidden.serverRolls }
        );
    };
}
