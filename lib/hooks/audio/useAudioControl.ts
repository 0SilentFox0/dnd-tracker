'use client';

import { useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { writeAudioSnapshot } from './audio-snapshot';
import type { AudioHost } from './host';

import { isConflict,useSingleFlight } from '@/lib/hooks/common';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { translateIssue } from '@/lib/i18n/translate/translate-issue';
import { errorMessage } from '@/lib/utils/common/error-message';
import type { BattleAudioCommand } from '@/types/media/audio';

export interface AudioControl {
    send(cmd: BattleAudioCommand): void;
    pending: boolean;
}

export function useAudioControl(host: AudioHost): AudioControl | null {
    const { queryKey, send, onFailure, isDM } = host;

    const t = useTranslator();

    const queryClient = useQueryClient();

    const singleFlight = useSingleFlight();

    const { mutateAsync, isPending } = useMutation({
        mutationFn: send,
        onSuccess: (fresh) => writeAudioSnapshot(queryClient, queryKey, fresh),
        onError: (error) => {
            if (isConflict(error))
                void queryClient.invalidateQueries({ queryKey });

            onFailure(
                translateIssue(t, {
                    message: errorMessage(error, 'music.player.controlFailed'),
                })
            );
        },
    });

    const control = useMemo(
        () => ({
            // onError already handled the error
            send: (cmd: BattleAudioCommand) =>
                void singleFlight(() =>
                    mutateAsync(cmd).catch(() => undefined)
                ),
            pending: isPending,
        }),
        [singleFlight, mutateAsync, isPending]
    );

    return isDM ? control : null;
}
