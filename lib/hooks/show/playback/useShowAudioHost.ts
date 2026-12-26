'use client';

import { useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { writeShowSnapshot } from './show-snapshot';
import { useShowState } from './useShowState';

import { getShow, sendShow } from '@/lib/api/show';
import type { AudioHost } from '@/lib/hooks/audio';
import { showKeys } from '@/lib/hooks/show/keys';
import type { BattleAudioCommand } from '@/types/media/audio';
import type { ShowSnapshot } from '@/types/media/show';

export function useShowAudioHost({
    campaignId,
    isDM,
    silent,
    readLibrary,
    onFailure,
}: {
    campaignId: string;
    isDM: boolean;
    silent?: boolean;
    readLibrary?: boolean;
    onFailure(message: string): void;
}): AudioHost {
    const queryClient = useQueryClient();

    const { show } = useShowState(campaignId);

    return useMemo(() => {
        const apply = async (pending: Promise<ShowSnapshot>) => {
            const fresh = await pending;

            writeShowSnapshot(queryClient, campaignId, fresh);

            return {
                audio: fresh.show?.audio ?? null,
                clockOffsetMs: fresh.clockOffsetMs,
            };
        };

        return {
            campaignId,
            isDM,
            silent,
            readLibrary,
            queryKey: showKeys.audio(campaignId),
            seed: show?.audio,
            fetch: () => apply(getShow(campaignId)),
            send: (cmd: BattleAudioCommand) =>
                apply(sendShow(campaignId, { action: 'audio', command: cmd })),
            onFailure,
        };
    }, [
        campaignId,
        isDM,
        silent,
        readLibrary,
        show?.audio,
        queryClient,
        onFailure,
    ]);
}
