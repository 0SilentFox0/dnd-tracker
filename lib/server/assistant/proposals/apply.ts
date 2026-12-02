import { applyClaimed } from './apply-claimed';
import { SELECT } from './store';
import type { ApplyResult, Tx } from './types';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/config';
import { chatCaller } from '@/lib/server/assistant/caller';
import {
    legacyPreview,
    reconcileLegacyProposal,
} from '@/lib/server/assistant/legacy-proposals';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import { scenarioResult } from '@/lib/server/scenario/action-service';
import { requestDigest } from '@/lib/utils/battle/store/stable-json';

const fail = (
    status: Extract<ApplyResult, { ok: false }>['status'],
    error: string
): ApplyResult => ({ ok: false, status, error });

type LinkedGuard = {
    tx: Tx;
    campaignId: string;
    userId: string;
    proposalId: string;
    locale: Locale;
};

async function checkLinkedIntent({
    tx,
    campaignId,
    userId,
    proposalId,
    locale,
}: LinkedGuard): Promise<ApplyResult | undefined> {
    const linked = await tx.assistantIntent.findUnique({
        where: { legacyProposalId: proposalId },
    });

    if (!linked) return undefined;

    if (
        linked.userId !== userId ||
        linked.status !== 'pending' ||
        linked.expiresAt <= new Date()
    )
        return fail(409, API_ERRORS.AI_PROPOSAL_DONE);

    const fresh = await legacyPreview(
        chatCaller(campaignId, userId, null, locale),
        proposalId
    );

    if (requestDigest(fresh.preconditions) === requestDigest(linked.expected))
        return undefined;

    await tx.aiProposal.update({
        where: { id: proposalId },
        data: { status: 'stale' },
    });
    await reconcileLegacyProposal(tx, campaignId, proposalId, 'stale');

    return fail(409, API_ERRORS.AI_PROPOSAL_STALE);
}

async function settleApplied(
    tx: Tx,
    guard: Omit<LinkedGuard, 'userId'>,
    result: Awaited<ReturnType<typeof applyClaimed>>,
    executingIntentId: string | undefined
): Promise<ApplyResult> {
    const { campaignId, proposalId, locale } = guard;

    if (result.ok) {
        await reconcileLegacyProposal(
            tx,
            campaignId,
            proposalId,
            'applied',
            scenarioResult(
                'page' in result
                    ? { page: result.page }
                    : { deck: result.deck },
                undefined,
                locale
            ),
            executingIntentId
        );

        return result;
    }

    if ('settled' in result) {
        await reconcileLegacyProposal(
            tx,
            campaignId,
            proposalId,
            result.settled
        );

        const { settled: _settled, ...failure } = result;

        return failure;
    }

    await tx.aiProposal.updateMany({
        where: { id: proposalId },
        data: { status: 'pending' },
    });

    return result;
}

export async function applyProposal(
    campaignId: string,
    userId: string,
    proposalId: string,
    executingIntentId?: string,
    locale: Locale = DEFAULT_LOCALE
): Promise<ApplyResult> {
    return withCampaignRuntimeWrite(
        campaignId,
        async (tx): Promise<ApplyResult> => {
            const proposal = await tx.aiProposal.findFirst({
                where: { id: proposalId, campaignId },
                select: SELECT,
            });

            if (!proposal) return fail(404, API_ERRORS.AI_PROPOSAL_NOT_FOUND);

            if (proposal.status !== 'pending')
                return fail(409, API_ERRORS.AI_PROPOSAL_DONE);

            const guard = { tx, campaignId, userId, proposalId, locale };

            const blocked = executingIntentId
                ? undefined
                : await checkLinkedIntent(guard);

            if (blocked) return blocked;

            const claimed = await tx.aiProposal.updateMany({
                where: { id: proposalId, campaignId, status: 'pending' },
                data: { status: 'applied' },
            });

            if (claimed.count === 0)
                return fail(409, API_ERRORS.AI_PROPOSAL_DONE);

            return settleApplied(
                tx,
                guard,
                await applyClaimed(tx, campaignId, userId, proposal, locale),
                executingIntentId
            );
        }
    );
}
