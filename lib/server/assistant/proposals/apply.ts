import { chatCaller } from '../caller';
import { legacyPreview } from './link';
import { reconcileLegacyProposal } from './reconcile';
import { applySlideOps } from './slide-ops';
import { type Row, SELECT } from './store';
import type { ApplyFailure, ApplyResult, Tx } from './types';

import { readProposalOps } from '@/lib/ai/proposal-ops';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/config';
import { preconditionsHold } from '@/lib/server/assistant/execution/execution-state';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import { scenarioResult } from '@/lib/server/scenario/action-service';
import { applyScenarioOps } from '@/lib/server/scenario/apply-ops';
import type { AddSlideAiOp, ScenarioAiOp } from '@/types/ai';

type Writing = Extract<ApplyResult, { ok: true }> | ApplyFailure;

const fail = (
    status: ApplyFailure['status'],
    error: string
): ApplyFailure => ({ ok: false, status, error });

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
}: LinkedGuard): Promise<ApplyFailure | undefined> {
    const linked = await tx.assistantIntent.findUnique({
        where: { legacyProposalId: proposalId },
    });

    if (!linked) return undefined;

    // The DM's own click is the confirmation, so an expired intent does not block it.
    if (
        linked.userId !== userId ||
        !['pending', 'expired'].includes(linked.status)
    )
        return fail(409, API_ERRORS.AI_PROPOSAL_DONE);

    // A cleared intent has nothing to compare; the ops still check their `before`.
    if (linked.redactedAt) return undefined;

    const fresh = await legacyPreview(
        chatCaller(campaignId, userId, null, locale),
        proposalId
    );

    if (preconditionsHold(fresh, linked.expected)) return undefined;

    await tx.aiProposal.update({
        where: { id: proposalId },
        data: { status: 'stale' },
    });
    await reconcileLegacyProposal(tx, campaignId, proposalId, 'stale');

    return fail(409, API_ERRORS.AI_PROPOSAL_STALE);
}

async function writeOps(
    { tx, campaignId, userId, locale }: LinkedGuard,
    proposal: Row
): Promise<Writing> {
    const ops = readProposalOps(proposal.ops);

    if (
        ops.length === 0 &&
        Array.isArray(proposal.ops) &&
        proposal.ops.length > 0
    )
        throw new Error('ai proposal ops are unreadable');

    const slideOps = ops.filter((o): o is AddSlideAiOp => o.op === 'addSlide');

    if (slideOps.length === 0)
        return applyScenarioOps(tx, {
            campaignId,
            userId,
            pageId: proposal.pageId,
            ops: ops as ScenarioAiOp[],
        });

    return slideOps.length === ops.length
        ? applySlideOps(tx, campaignId, proposal, slideOps, locale)
        : fail(400, API_ERRORS.AI_PROPOSAL_INVALID);
}

/** Only a failure with `closes` is final; any other hands the claim back, so the DM can retry. */
async function settle(
    { tx, campaignId, proposalId, locale }: LinkedGuard,
    result: Writing,
    executingIntentId: string | undefined
): Promise<ApplyResult> {
    const where = { id: proposalId };

    if (result.ok) {
        const page = 'page' in result ? result.page : null;

        await tx.aiProposal.update({
            where,
            data: {
                status: 'applied',
                ...(page && { appliedVersion: page.version }),
            },
        });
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

    const { closes, ...failure } = result;

    if (closes) {
        await tx.aiProposal.update({ where, data: { status: closes } });
        await reconcileLegacyProposal(tx, campaignId, proposalId, closes);
    } else
        await tx.aiProposal.updateMany({ where, data: { status: 'pending' } });

    return failure;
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

            return settle(
                guard,
                await writeOps(guard, proposal),
                executingIntentId
            );
        }
    );
}
