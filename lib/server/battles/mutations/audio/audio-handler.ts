import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus } from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import { battleRecordHttp } from '@/lib/server/battles/http';
import { withAccess } from '@/lib/utils/api/access/as-dm';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import type {
    BattleAudioResponse,
    BattleAudioState,
} from '@/types/media/audio';

const findAudio = (campaignId: string, battleId: string) =>
    prisma.battleScene.findFirst({
        where: { id: battleId, campaignId },
        select: { audio: true, status: true },
    });

export async function readBattleAudio(
    campaignId: string,
    battleId: string
): Promise<NextResponse> {
    return withAccess(campaignId, 'read battle audio', async (access) => {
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
    });
}

export function commandBattleAudio(
    req: Request,
    campaignId: string,
    battleId: string
) {
    return battleRecordHttp(req, campaignId, 'audio', battleId);
}
