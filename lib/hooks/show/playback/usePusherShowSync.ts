'use client';

import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { writeShowSnapshot } from './show-snapshot';

import { SOUNDBOARD_PLAY_EVENT } from '@/lib/constants/media/soundboard';
import { useSessionUser } from '@/lib/hooks/auth';
import { type PusherHandlers, usePusherChannel } from '@/lib/hooks/common';
import { showKeys } from '@/lib/hooks/show/keys';
import { armUnlock, handleSoundPlayEvent } from '@/lib/hooks/soundboard';
import { useWorldSync } from '@/lib/hooks/world/useWorldSync';
import {
    notifyChannelName,
    SHOW_EPHEMERAL_EVENT,
    SHOW_STATE_EVENT,
    showChannelName,
    WORLD_CHANGED_EVENT,
} from '@/lib/pusher/channels';
import { showEphemeralSchema } from '@/lib/schemas/campaign/show-layers';
import { mergeShowEvent } from '@/lib/utils/show/merge-show';
import type { ShowEvent, ShowSnapshot } from '@/types/media/show';
import type { ShowEphemeral } from '@/types/media/show-layers';

export function usePusherShowSync(
    campaignId: string,
    enabled = true,
    onEphemeral?: (event: ShowEphemeral) => void
): void {
    const queryClient = useQueryClient();

    const world = useWorldSync(campaignId, enabled);

    useEffect(armUnlock, []);

    const user = useSessionUser();

    const ephemeral: PusherHandlers = onEphemeral
        ? {
              [SHOW_EPHEMERAL_EVENT]: (data) => {
                  const parsed = showEphemeralSchema.safeParse(data);

                  if (parsed.success) onEphemeral(parsed.data);
              },
          }
        : {};

    // a slide shown to some of the players has its ink sent to each of them alone
    usePusherChannel(
        enabled && onEphemeral && user ? notifyChannelName(user.id) : null,
        ephemeral
    );

    usePusherChannel(
        enabled ? showChannelName(campaignId) : null,
        {
            [SHOW_STATE_EVENT]: (data) => {
                const event = data as ShowEvent | null;

                if (!event) return;

                const merge = mergeShowEvent(
                    queryClient.getQueryData<ShowSnapshot>(
                        showKeys.state(campaignId)
                    )?.show ?? null,
                    event
                );

                if (merge.kind === 'apply')
                    writeShowSnapshot(queryClient, campaignId, {
                        show: merge.show,
                    });
                else if (merge.kind === 'refetch')
                    void queryClient.invalidateQueries({
                        queryKey: showKeys.state(campaignId),
                    });
            },
            ...ephemeral,
            [SOUNDBOARD_PLAY_EVENT]: (data) =>
                handleSoundPlayEvent(campaignId, data),
            [WORLD_CHANGED_EVENT]: world.onSharedEvent,
        },
        {
            // the HTML state is older than the subscription: events in between would be lost
            onSubscribed: () => {
                void queryClient.invalidateQueries({
                    queryKey: showKeys.state(campaignId),
                });
                world.catchUp();
            },
            onError: (error) =>
                console.warn(
                    '[show-sync] show channel subscription failed',
                    error
                ),
        }
    );
}
