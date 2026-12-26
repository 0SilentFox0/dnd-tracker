import type { Prisma } from '@prisma/client';

import type { ActionResult } from '../types';

import 'server-only';
import { receiptBase } from '@/lib/server/assistant/execution/receipts';

/** The proposal ended on its own page: its intent in the review queue ends the same way. */
export async function reconcileLegacyProposal(
    tx: Prisma.TransactionClient,
    campaignId: string,
    proposalId: string,
    status: 'applied' | 'rejected' | 'stale',
    result: ActionResult | null = null,
    executingIntentId?: string
) {
    const linked = await tx.assistantIntent.findUnique({
        where: { legacyProposalId: proposalId },
    });

    if (!linked || linked.campaignId !== campaignId) return;

    await tx.assistantIntent.update({
        where: { id: linked.id },
        data: { status },
    });

    if (status !== 'applied' || linked.id === executingIntentId) return;

    await tx.assistantReceipt.upsert({
        where: { intentId: linked.id },
        update: {},
        create: {
            ...receiptBase(linked),
            status,
            result: result as Prisma.InputJsonValue,
            effects: { items: [], completed: [] },
            effectsStatus: 'complete',
        },
    });
}
