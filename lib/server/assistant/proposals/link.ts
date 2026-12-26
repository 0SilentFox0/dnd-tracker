import type { Prisma } from '@prisma/client';

import type { ActionPreview, AssistantCaller } from '../types';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { ASSISTANT_LIMITS } from '@/lib/constants/platform/assistant';
import { prisma } from '@/lib/db';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { authorizeAssistant } from '@/lib/server/assistant/execution/authorize';
import { intentSummary } from '@/lib/server/assistant/execution/intent-store';
import { ContentError } from '@/lib/server/content/errors';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import { scenarioState } from '@/lib/server/scenario/action-service';
import { requestDigest } from '@/lib/utils/battle/store/stable-json';
import { jsonContent } from '@/lib/utils/common/records/json';

export const LEGACY_PROPOSAL_ID = 'scenario.legacy-proposal';

export const LEGACY_PROPOSAL_NEED = {
    access: 'dm' as const,
    scope: 'scenario:write' as const,
    sessionOnly: true as const,
};

export async function legacyPreview(
    caller: AssistantCaller,
    proposalId: string
): Promise<ActionPreview> {
    const proposal = await prisma.aiProposal.findFirst({
        where: { id: proposalId, campaignId: caller.actor.campaignId },
        select: {
            id: true,
            pageId: true,
            summary: true,
            ops: true,
            status: true,
        },
    });

    if (!proposal)
        throw new ContentError(API_ERRORS.AI_PROPOSAL_NOT_FOUND, 404);

    if (proposal.status !== 'pending')
        throw new ContentError(API_ERRORS.ASSISTANT_PROPOSAL_ALREADY_DONE, 409);

    const state = await scenarioState(
        caller.actor,
        proposal.pageId,
        proposal.ops
    );

    const target = {
        domain: 'scenario',
        id: proposal.pageId,
        name:
            state.page?.title ??
            (await getTranslator(caller.locale, 'assistant'))(
                'results.scenario'
            ),
    };

    return {
        summary: proposal.summary,
        targets: [target],
        changes: [
            {
                target,
                path: 'ops',
                before: jsonContent(state.page),
                after: proposal.ops,
            },
        ],
        warnings: [],
        effects: [
            {
                kind: 'update',
                targets: [target],
                description: proposal.summary,
            },
        ],
        preconditions: { fingerprint: requestDigest({ proposal, state }) },
    };
}

export async function linkLegacyProposal(
    caller: AssistantCaller,
    proposalId: string
) {
    // Old proposals have no trusted originating token identity. Only a real DM session may claim them.
    if (caller.actor.via !== 'session')
        throw new ContentError(API_ERRORS.ASSISTANT_DM_SESSION_REQUIRED, 403);

    return withCampaignRuntimeWrite(caller.actor.campaignId, async (tx) => {
        await authorizeAssistant(caller, LEGACY_PROPOSAL_NEED, 'execute', tx);

        const existing = await tx.assistantIntent.findUnique({
            where: { legacyProposalId: proposalId },
        });

        if (existing) {
            if (
                existing.campaignId !== caller.actor.campaignId ||
                existing.userId !== caller.actor.userId
            )
                throw new ContentError(
                    API_ERRORS.ASSISTANT_ACTION_FORBIDDEN,
                    403
                );

            return intentSummary(existing);
        }

        const preview = await legacyPreview(caller, proposalId);

        const originKey = requestDigest({
            legacy: proposalId,
            campaignId: caller.actor.campaignId,
        });

        const payload = { proposalId };

        const row = await tx.assistantIntent.create({
            data: {
                campaignId: caller.actor.campaignId,
                userId: caller.actor.userId,
                channel: 'chat',
                originKey,
                requestId: proposalId,
                requestHash: requestDigest({
                    actionId: LEGACY_PROPOSAL_ID,
                    input: payload,
                }),
                actionId: LEGACY_PROPOSAL_ID,
                legacyProposalId: proposalId,
                summary: preview.summary,
                targets: preview.targets,
                payload,
                preview: preview as Prisma.InputJsonValue,
                expected: preview.preconditions as Prisma.InputJsonValue,
                status: 'pending',
                expiresAt: new Date(Date.now() + ASSISTANT_LIMITS.intentTtlMs),
            },
        });

        return intentSummary(row);
    });
}
export async function stageLegacyProposals(caller: AssistantCaller) {
    if (caller.actor.via !== 'session') return [];

    const proposals = await prisma.aiProposal.findMany({
        where: { campaignId: caller.actor.campaignId, status: 'pending' },
        select: { id: true },
        orderBy: { createdAt: 'desc' },
        take: 50,
    });

    const summaries = [];

    for (const proposal of proposals)
        summaries.push(await linkLegacyProposal(caller, proposal.id));

    return summaries;
}

export const listIntentLinks = (
    campaignId: string,
    userId: string,
    proposalIds: string[]
) =>
    prisma.assistantIntent.findMany({
        where: { campaignId, userId, legacyProposalId: { in: proposalIds } },
        select: { id: true, legacyProposalId: true },
    });
