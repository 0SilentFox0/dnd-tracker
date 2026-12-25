import { NextResponse } from 'next/server';
import { z } from 'zod';

import { requireCharacterOf } from '../access';
import {
    campaignGate,
    characterHandler,
    defineCharacterOperation,
} from '../operation-runner';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterStatus } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { grantStartingKit } from '@/lib/server/characters/kit/grant-kit';
import { lockCharacters } from '@/lib/server/characters/lock';
import { ContentError } from '@/lib/server/content/errors';
import { systemServerOf } from '@/lib/server/systems/lookup';
import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';

const reviewSchema = z.discriminatedUnion('action', [
    z.object({ action: z.literal('approve') }),
    z.object({
        action: z.literal('return'),
        note: z.string().trim().min(1).max(1000),
    }),
]);

const REVIEWED_SELECT = { id: true, status: true, reviewNote: true } as const;

/** The draft's kit is granted on the pending -> active transition only, so approving again adds nothing. */
async function approveDraft(
    { campaign, userId }: CampaignAccessResult,
    campaignId: string,
    characterId: string
) {
    const kitOf = await systemServerOf(campaign.rules).drafts?.kit?.({
        campaignId,
        rules: campaign.rules,
    });

    return prisma.$transaction(async (tx) => {
        await lockCharacters(tx, [characterId]);

        const draft = await tx.character.findUnique({
            where: { id: characterId },
            select: { status: true, classes: true },
        });

        const reviewed = await tx.character.update({
            where: { id: characterId },
            data: { status: CharacterStatus.ACTIVE, reviewNote: null },
            select: REVIEWED_SELECT,
        });

        const kit =
            draft?.status === CharacterStatus.PENDING ? kitOf?.(draft) : null;

        if (!kit) return reviewed;

        const { skipped } = await grantStartingKit(
            tx,
            {
                campaignId,
                characterId,
                actorUserId: userId,
            },
            kit
        );

        return skipped.length > 0
            ? { ...reviewed, kitSkipped: skipped }
            : reviewed;
    });
}

function returnDraft(characterId: string, note: string) {
    return prisma.$transaction(async (tx) => {
        await lockCharacters(tx, [characterId]);

        const draft = await tx.character.findUnique({
            where: { id: characterId },
            select: { status: true },
        });

        if (draft?.status !== CharacterStatus.PENDING)
            throw new ContentError(API_ERRORS.REVIEW_NOT_PENDING, 400);

        return tx.character.update({
            where: { id: characterId },
            data: { reviewNote: note },
            select: REVIEWED_SELECT,
        });
    });
}

export const reviewOperation = defineCharacterOperation({
    name: 'review',
    action: 'review character',
    schema: reviewSchema,
    gate: async (ctx) => {
        const access = await campaignGate(ctx);

        if (access instanceof NextResponse) return access;

        const gate = await requireCharacterOf(
            ctx.campaignId,
            prisma.character.findUnique({
                where: { id: ctx.characterId },
                select: { campaignId: true, status: true },
            }),
            { access }
        );

        return gate instanceof NextResponse
            ? gate
            : {
                  ...gate,
                  access,
                  campaignId: ctx.campaignId,
                  characterId: ctx.characterId,
              };
    },
    run: async ({ access, campaignId, characterId }, data) => {
        if (data.action === 'return')
            return returnDraft(characterId, data.note);

        return approveDraft(access, campaignId, characterId);
    },
});

export const reviewCharacter = characterHandler(reviewOperation);
