import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterStatus } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { loadOwnedDraftCharacter } from '@/lib/server/characters/draft-store';
import { requireCampaignAccess } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/api-response';

export async function withdrawDraft(
    campaignId: string,
    characterId: string
): Promise<NextResponse> {
    const access = await requireCampaignAccess(campaignId);

    if (access instanceof NextResponse) return access;

    const character = await loadOwnedDraftCharacter(campaignId, characterId);

    if (character instanceof NextResponse) return character;

    if (character.controlledBy !== access.userId)
        return errorResponse(API_ERRORS.FORBIDDEN, 403);

    if (character.status !== CharacterStatus.PENDING)
        return errorResponse(API_ERRORS.DRAFT_NOT_PENDING, 400);

    const { count } = await prisma.character.deleteMany({
        where: { id: characterId, status: CharacterStatus.PENDING },
    });

    if (count === 0) return errorResponse(API_ERRORS.DRAFT_NOT_PENDING, 400);

    return NextResponse.json({ success: true });
}
