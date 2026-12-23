import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus } from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import { battleRecordHttp } from '@/lib/server/battles/http';
import { requireCampaignAccess } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/api-response';
import { handleApiError } from '@/lib/utils/api/error-handler';
import type { BattleAudioResponse, BattleAudioState } from '@/types/audio';

const findAudio = (campaignId: string, battleId: string) =>
    prisma.battleScene.findFirst({
        where: { id: battleId, campaignId },
        select: { audio: true, status: true },
    });

export async function readBattleAudio(
    campaignId: string,
    battleId: string
): Promise<NextResponse> {
    try {
        const access = await requireCampaignAccess(campaignId, false);

        if (access instanceof NextResponse) return access;

        const battle = await findAudio(campaignId, battleId);

        if (!battle) return errorResponse(API_ERRORS.NOT_FOUND, 404);

        const hidden = !access.isDM && battle.status === BattleStatus.PREPARED;

        const body: BattleAudioResponse = {
            audio: hidden
                ? null
                : ((battle.audio ?? null) as BattleAudioState | null),
        };

        return NextResponse.json(body, {
            headers: { 'Cache-Control': 'no-store' },
        });
    } catch (error) {
        return handleApiError(error, { action: 'read battle audio' });
    }
}

export function commandBattleAudio(
    req: Request,
    campaignId: string,
    battleId: string
) {
    return battleRecordHttp(req, campaignId, 'audio', battleId);
}
