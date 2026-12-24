import { z } from 'zod';

import type { AssistantWriteAction } from '../types';
import { applyProposal } from './apply';
import {
    LEGACY_PROPOSAL_ID,
    LEGACY_PROPOSAL_NEED,
    legacyPreview,
} from './link';
import { rejectProposal } from './store';

import 'server-only';
import { ContentError } from '@/lib/server/content/errors';
import { scenarioResult } from '@/lib/server/scenario/action-service';

const input = z.object({ proposalId: z.string().min(1).max(40) });

/** Puts a stored proposal through the review queue. */
export const LEGACY_PROPOSAL_ACTION: AssistantWriteAction = {
    id: LEGACY_PROPOSAL_ID,
    title: 'Existing proposal',
    description: 'The single legacy apply path',
    input,
    need: LEGACY_PROPOSAL_NEED,
    effect: 'write',
    confirmation: 'standard',
    prepare: (caller, raw) =>
        legacyPreview(caller, input.parse(raw).proposalId),
    execute: async ({ caller, intentId }, raw) => {
        const result = await applyProposal(
            caller.actor.campaignId,
            caller.actor.userId,
            input.parse(raw).proposalId,
            intentId,
            caller.locale
        );

        if (!result.ok) throw new ContentError(result.error, result.status);

        return scenarioResult(
            'page' in result ? { page: result.page } : { deck: result.deck },
            undefined,
            caller.locale
        );
    },
    onClosed: async (tx, { campaignId, legacyProposalId }, status) => {
        if (!legacyProposalId) return;

        if (status === 'rejected') {
            await rejectProposal(campaignId, legacyProposalId);

            return;
        }

        await tx.aiProposal.updateMany({
            where: { id: legacyProposalId, campaignId, status: 'pending' },
            data: { status },
        });
    },
};
