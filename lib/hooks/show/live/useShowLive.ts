'use client';

import { useMemo, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { showKeys } from '../keys';
import { useShowCommandMutation } from '../useShowControl';

import { ApiError } from '@/lib/api/client';
import { postShowEphemeral } from '@/lib/api/show';
import type { ShowCommand } from '@/types/show';
import type { LiveStroke, ShowEphemeral } from '@/types/show-layers';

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

    const { mutateAsync } = useShowCommandMutation(campaignId, onFailure);

    const queue = useRef<Promise<unknown>>(Promise.resolve());

    const warned = useRef(false);

    const { slideId, deckId } = ctx;

    return useMemo(() => {
        const command = (cmd: ShowCommand) => {
            queue.current = queue.current.then(() =>
                mutateAsync(cmd).catch((error: unknown) => {
                    if (
                        error instanceof ApiError &&
                        error.errorKey === 'errors.slideLayerNotFound' &&
                        deckId
                    )
                        void queryClient.invalidateQueries({
                            queryKey: showKeys.deck(campaignId, deckId),
                        });
                })
            );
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
