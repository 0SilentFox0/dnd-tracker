import { NextResponse } from 'next/server';
import { z } from 'zod';

import { requireCharacterSelect } from '../access';
import {
    campaignGate,
    characterHandler,
    defineCharacterOperation,
} from '../operation-runner';

import { getCachedClasses } from '@/lib/cache/reference-data';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterStatus } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { grantStartingKit } from '@/lib/server/characters/kit/grant-kit';
import { lockCharacters } from '@/lib/server/characters/lock';
import { ContentError } from '@/lib/server/content/errors';
import type { CampaignAccessResult } from '@/lib/utils/api/api-auth';
import { pickedKit } from '@/lib/utils/characters/choices/kit';
import { choicesStateOf } from '@/lib/utils/characters/choices/picks';
import { classesById } from '@/lib/utils/characters/classes';
import { classesEnabled as hasClasses } from '@/lib/utils/characters/classes/classes-enabled';
import { toGameClassData } from '@/lib/utils/characters/classes/row';
import { parseRules } from '@/lib/utils/rules/schema';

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
    const classesEnabled = hasClasses(parseRules(campaign.rules));

    const byId = classesEnabled
        ? classesById(
              (await getCachedClasses(campaignId)).map(toGameClassData)
          )
        : {};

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
            draft?.status === CharacterStatus.PENDING
                ? pickedKit(choicesStateOf(draft).classes, byId)
                : null;

        if (!kit) return reviewed;

        const { skipped } = await grantStartingKit(
            tx,
            {
                campaignId,
                characterId,
                actorUserId: userId,
                classesEnabled,
            },
            kit
        );

        return skipped.length > 0
            ? { ...reviewed, kitSkipped: skipped }
            : reviewed;
    });
}

export const reviewOperation = defineCharacterOperation({
    name: 'review',
    action: 'review character',
    schema: reviewSchema,
    gate: async (ctx) => {
        const access = await campaignGate(ctx);

        if (access instanceof NextResponse) return access;

        const gate = await requireCharacterSelect(
            ctx.campaignId,
            ctx.characterId,
            { campaignId: true, status: true },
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
    run: async ({ access, campaignId, character, characterId }, data) => {
        if (data.action === 'return') {
            if (character.status !== CharacterStatus.PENDING)
                throw new ContentError(API_ERRORS.REVIEW_NOT_PENDING, 400);

            return prisma.character.update({
                where: { id: characterId },
                data: { reviewNote: data.note },
                select: REVIEWED_SELECT,
            });
        }

        return approveDraft(access, campaignId, characterId);
    },
});

export const reviewCharacter = characterHandler(reviewOperation);
