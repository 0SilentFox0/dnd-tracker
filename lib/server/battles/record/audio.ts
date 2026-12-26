import { after } from 'next/server';
import { Prisma } from '@prisma/client';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus } from '@/lib/constants/battle';
import { prisma } from '@/lib/db';
import {
    BATTLE_AUDIO_EVENT,
    battleChannelName,
    battleDmChannelName,
} from '@/lib/pusher/channels';
import { safePusherTrigger } from '@/lib/pusher/safe-trigger';
import { pusherServer } from '@/lib/pusher/server';
import type { ActionExecutionContext } from '@/lib/server/assistant/types';
import { loadAudioLibrary } from '@/lib/server/audio/track-store';
import { ContentError } from '@/lib/server/content/errors';
import { afterContentCommit } from '@/lib/server/content/write-context';
import {
    applyAudioCommand,
    commandNeedsLibrary,
} from '@/lib/utils/audio/audio-command';
import { toInputJson } from '@/lib/utils/common/records/json';
import type { BattleAudioCommand, BattleAudioState } from '@/types/media/audio';

export async function writeBattleAudioCommand(
    campaignId: string,
    battleId: string,
    cmd: BattleAudioCommand
): Promise<BattleAudioState> {
    const row = await prisma.battleScene.findFirst({
        where: { id: battleId, campaignId },
        select: { id: true, audio: true, status: true },
    });

    if (!row) throw new ContentError(API_ERRORS.NOT_FOUND, 404);

    return applyBattleAudio({ campaignId }, row, cmd);
}

export async function applyBattleAudio(
    {
        campaignId,
        execution,
    }: { campaignId: string; execution?: ActionExecutionContext },
    row: { id: string; audio: unknown; status: string },
    cmd: BattleAudioCommand
): Promise<BattleAudioState> {
    const prev = row.audio as BattleAudioState | null;

    const result = applyAudioCommand(prev, cmd, {
        now: Date.now(),
        library: commandNeedsLibrary(cmd)
            ? await loadAudioLibrary(campaignId)
            : [],
    });

    if (!result.ok) throw new ContentError(result.message, 422);

    const next = result.value;

    const { count } = await prisma.battleScene.updateMany({
        where: {
            id: row.id,
            campaignId,
            audio: prev
                ? { path: ['seq'], equals: prev.seq }
                : { equals: Prisma.DbNull },
        },
        data: { audio: toInputJson(next) },
    });

    if (!count) throw new ContentError(API_ERRORS.BATTLE_AUDIO_CONFLICT, 409);

    const message = {
        channel:
            row.status === BattleStatus.PREPARED
                ? battleDmChannelName(row.id)
                : battleChannelName(row.id),
        event: BATTLE_AUDIO_EVENT,
        payload: { battleId: row.id, audio: next },
    };

    if (execution)
        execution.afterCommit({
            key: `${execution.intentId}:battle-audio`,
            kind: 'publish',
            payload: JSON.parse(JSON.stringify({ battleMessages: [message] })),
        });
    else
        afterContentCommit(() =>
            after(() =>
                safePusherTrigger(
                    pusherServer,
                    message.channel,
                    message.event,
                    message.payload,
                    { action: 'battle audio' }
                )
            )
        );

    return next;
}
