import 'server-only';
import { prisma } from '@/lib/db';

export const listIntentLinks = (
    campaignId: string,
    userId: string,
    proposalIds: string[]
) =>
    prisma.assistantIntent.findMany({
        where: { campaignId, userId, legacyProposalId: { in: proposalIds } },
        select: { id: true, legacyProposalId: true },
    });
