import { NextResponse } from 'next/server';

import { guarded } from '@/lib/ai/guarded';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { getRequestLocale } from '@/lib/i18n/request-locale';
import { listProposalsQuerySchema } from '@/lib/schemas/ai';
import { listIntentLinks } from '@/lib/server/assistant/intent-links';
import {
    applyProposal,
    listProposals,
    listProposalSummaries,
    rejectProposal,
} from '@/lib/server/assistant/proposals';
import { errorResponse } from '@/lib/utils/api/api-response';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/utils/api/cache-headers';
import { requireNonDemoDM } from '@/lib/utils/api/require-non-demo-dm';

export const listProposalsHandler = (req: Request, campaignId: string) =>
    guarded(
        'list ai proposals',
        () => requireNonDemoDM(campaignId),
        async (access) => {
            const query = listProposalsQuerySchema.safeParse(
                Object.fromEntries(new URL(req.url).searchParams)
            );

            if (!query.success)
                return errorResponse(
                    API_ERRORS.INVALID_QUERY,
                    400,
                    query.error.issues
                );

            const { summary, workspace, ...filter } = query.data;

            if (summary)
                return NextResponse.json(
                    await listProposalSummaries(campaignId, filter)
                );

            const proposals = await listProposals(campaignId, filter);

            if (!workspace) return NextResponse.json(proposals);

            const links = await listIntentLinks(
                campaignId,
                access.userId,
                proposals.map((p) => p.id)
            );

            return NextResponse.json(
                proposals.map((p) => ({
                    ...p,
                    assistantIntentId: links.find(
                        (link) => link.legacyProposalId === p.id
                    )?.id,
                })),
                { headers: PRIVATE_NO_STORE_HEADERS }
            );
        }
    );

export const applyProposalHandler = (campaignId: string, proposalId: string) =>
    guarded(
        'apply ai proposal',
        () => requireNonDemoDM(campaignId),
        async (access) => {
            const result = await applyProposal(
                campaignId,
                access.userId,
                proposalId,
                undefined,
                await getRequestLocale()
            );

            return result.ok
                ? NextResponse.json(
                      'deck' in result ? { deck: result.deck } : result.page
                  )
                : errorResponse(result.error, result.status);
        }
    );

export const rejectProposalHandler = (campaignId: string, proposalId: string) =>
    guarded(
        'reject ai proposal',
        () => requireNonDemoDM(campaignId),
        async () => {
            const row = await rejectProposal(campaignId, proposalId);

            return row
                ? NextResponse.json(row)
                : errorResponse(API_ERRORS.AI_PROPOSAL_DONE, 409);
        }
    );
