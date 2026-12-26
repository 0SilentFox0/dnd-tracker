'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { showKeys } from '../keys';

import { ApiError } from '@/lib/api/client';
import { postShowEphemeral } from '@/lib/api/show';
import { isConflict } from '@/lib/hooks/common';
import { useShowCommandMutation } from '@/lib/hooks/show/playback/useShowControl';
import type { ShowCommand } from '@/types/media/show';
import type { LiveStroke, ShowEphemeral } from '@/types/media/show-layers';

export interface ShowLiveActions {
    toggle(layerId: string, on: boolean): void;
    ink(stroke: LiveStroke): void;
    clear(): void;
    strike(layerId: string): void;
    chunk(e: Extract<ShowEphemeral, { type: 'ink' }>): void;
}

export function useShowLive(
    campaignId: string,
    ctx: { slideId: string | null; deckId: string | null },
    onFailure: (message: string) => void
): ShowLiveActions {
    const queryClient = useQueryClient();

    const quiet = useRef(false);

    const lastMessage = useRef('');

    const failure = useRef(onFailure);

    useEffect(() => {
        failure.current = onFailure;
    });

    const { mutateAsync } = useShowCommandMutation(campaignId, (message) => {
        lastMessage.current = message;

        if (!quiet.current) failure.current(message);
    });

    const queue = useRef<Promise<unknown>>(Promise.resolve());

    const warned = useRef(false);

    const { slideId, deckId } = ctx;

    return useMemo(() => {
        const command = (cmd: ShowCommand) => {
            const attempt = (retry: boolean): Promise<unknown> => {
                quiet.current = retry;

                return mutateAsync(cmd).catch((error: unknown) => {
                    if (
                        retry &&
                        isConflict(error)
                    )
                        return attempt(false);

                    if (retry) failure.current(lastMessage.current);

                    if (
                        error instanceof ApiError &&
                        error.errorKey === 'errors.slideLayerNotFound' &&
                        deckId
                    )
                        void queryClient.invalidateQueries({
                            queryKey: showKeys.deck(campaignId, deckId),
                        });
                });
            };

            queue.current = queue.current.then(() => attempt(true));
        };

        const relay = (e: ShowEphemeral) => {
            postShowEphemeral(campaignId, e).catch((error: unknown) => {
                if (warned.current) return;

                warned.current = true;
                console.warn('[show-live] ephemeral relay failed', error);
            });
        };

        return {
            toggle: (layerId, on) => command({ action: 'layer', layerId, on }),
            ink: (stroke) => {
                if (slideId)
                    command({ action: 'ink', slideId, stroke });
            },
            clear: () => command({ action: 'inkClear' }),
            strike: (layerId) => {
                if (slideId) relay({ type: 'strike', slideId, layerId });
            },
            chunk: relay,
        };
    }, [campaignId, deckId, mutateAsync, queryClient, slideId]);
}
