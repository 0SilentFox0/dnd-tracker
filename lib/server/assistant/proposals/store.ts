import type { Prisma } from '@prisma/client';

import { discardSlideFiles, slideUrls } from '../proposal-media';

import 'server-only';
import { readProposalOps } from '@/lib/ai/proposal-ops';
import { prisma } from '@/lib/db';
import { reconcileLegacyProposal } from '@/lib/server/assistant/legacy-proposals';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import { afterContentCommit } from '@/lib/server/content/write-context';
import { toInputJson } from '@/lib/utils/common/json';
import type { AiProposal, AiProposalOp, AiProposalStatus } from '@/types/ai';

export const SELECT = {
    id: true,
    pageId: true,
    threadId: true,
    summary: true,
    ops: true,
    status: true,
    appliedVersion: true,
    createdAt: true,
} as const;

export type Row = Prisma.AiProposalGetPayload<{ select: typeof SELECT }>;

const toProposal = (r: Row): AiProposal => ({
    ...r,
    ops: readProposalOps(r.ops),
    status: r.status as AiProposalStatus,
    createdAt: r.createdAt.toISOString(),
});

export async function createProposal(
    ctx: { campaignId: string; threadId: string | null },
    pageId: string,
    summary: string,
    ops: AiProposalOp[]
): Promise<AiProposal> {
    const row = await prisma.aiProposal.create({
        data: {
            campaignId: ctx.campaignId,
            threadId: ctx.threadId,
            pageId,
            summary,
            ops: toInputJson(ops),
        },
        select: SELECT,
    });

    return toProposal(row);
}

export async function listProposals(
    campaignId: string,
    filter: { pageId?: string; status?: AiProposalStatus }
): Promise<AiProposal[]> {
    const rows = await prisma.aiProposal.findMany({
        where: { campaignId, ...filter },
        select: SELECT,
        orderBy: { createdAt: 'desc' },
        take: 50,
    });

    return rows.map(toProposal);
}

export async function listProposalSummaries(
    campaignId: string,
    filter: { pageId?: string; status?: AiProposalStatus }
): Promise<Pick<AiProposal, 'id' | 'status'>[]> {
    return prisma.aiProposal.findMany({
        where: { campaignId, ...filter },
        select: { id: true, status: true },
        orderBy: { createdAt: 'desc' },
        take: 50,
    }) as Promise<Pick<AiProposal, 'id' | 'status'>[]>;
}

export async function rejectProposal(
    campaignId: string,
    proposalId: string
): Promise<AiProposal | null> {
    return withCampaignRuntimeWrite(campaignId, async (tx) => {
        const { count } = await tx.aiProposal.updateMany({
            where: {
                id: proposalId,
                campaignId,
                status: { in: ['pending', 'stale'] },
            },
            data: { status: 'rejected' },
        });

        if (count === 0) return null;

        const row = await tx.aiProposal.findUnique({
            where: { id: proposalId },
            select: SELECT,
        });

        await reconcileLegacyProposal(tx, campaignId, proposalId, 'rejected');

        if (row)
            afterContentCommit(() =>
                discardSlideFiles(
                    campaignId,
                    slideUrls(readProposalOps(row.ops))
                )
            );

        return row && toProposal(row);
    });
}
