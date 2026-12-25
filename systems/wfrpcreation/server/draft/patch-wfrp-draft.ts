import { NextResponse } from 'next/server';

import { wfrpDraftIdentitySchema } from './wfrp-draft-schema';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BODY_LIMITS } from '@/lib/constants/body-limits';
import { CharacterStatus } from '@/lib/constants/characters';
import { updatePendingDraft } from '@/lib/server/characters/draft-store';
import {
    type CampaignAccessResult,
    errorResponse,
    mergeDraftGoals,
    parseBody,
    prisma,
    resolveAvatarForPersistence,
} from '@/lib/server/systems/kit';
import { loadOwned } from '@/lib/utils/api/load-owned';
import { toInputJson } from '@/lib/utils/common/json';

export async function patchWfrpDraft(
    request: Request,
    campaignId: string,
    characterId: string,
    access: CampaignAccessResult
): Promise<NextResponse> {
    const character = await loadOwned(
        prisma.character.findUnique({
            where: { id: characterId },
            select: {
                campaignId: true,
                controlledBy: true,
                status: true,
            },
        }),
        campaignId,
        API_ERRORS.CHARACTER_NOT_FOUND
    );

    if (character instanceof NextResponse) return character;

    if (character.controlledBy !== access.userId)
        return errorResponse(API_ERRORS.FORBIDDEN, 403);

    if (character.status !== CharacterStatus.PENDING)
        return errorResponse(API_ERRORS.DRAFT_NOT_PENDING, 400);

    const data = await parseBody(wfrpDraftIdentitySchema, request, undefined, {
        maxBytes: BODY_LIMITS.inlineImage,
    });

    if (data instanceof NextResponse) return data;

    const avatar = await resolveAvatarForPersistence(data.avatar, {
        campaignId,
    });

    if (!avatar.ok)
        return errorResponse(avatar.message, 400, undefined, avatar.params);

    const result = await updatePendingDraft(characterId, (current) => ({
        name: data.name,
        alignment: data.alignment ?? null,
        background: data.background ?? null,
        goals: toInputJson(mergeDraftGoals(current.goals, data.goals)),
        avatar: avatar.avatar,
    }));

    return 'error' in result
        ? errorResponse(result.error, result.status)
        : NextResponse.json(result.updated);
}
