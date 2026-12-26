'use client';

import { useQueryClient } from '@tanstack/react-query';

import { notificationKeys } from './keys';

import { campaignKeys } from '@/lib/hooks/campaigns/keys';
import { characterKeys } from '@/lib/hooks/characters/keys';
import { usePusherChannel } from '@/lib/hooks/common';
import {
    GAME_CLOCK_EVENT,
    NOTIFICATIONS_CHANGED_EVENT,
    notifyChannelName,
} from '@/lib/pusher/channels';
import { daysCrossed } from '@/lib/utils/campaigns/game-clock';
import { hasExpiredSheetEffects } from '@/lib/utils/characters/sheet-effects/expired';
import type { GameClockEvent } from '@/types/campaign/campaigns';
import type { NotificationsChangedEvent } from '@/types/platform/notifications';

export function useNotificationsSync(userId: string | null): void {
    const queryClient = useQueryClient();

    usePusherChannel(userId ? notifyChannelName(userId) : null, {
        [NOTIFICATIONS_CHANGED_EVENT]: (data) => {
            const { campaignId } = data as NotificationsChangedEvent;

            void queryClient.invalidateQueries({
                queryKey: notificationKeys.all,
            });
            void queryClient.invalidateQueries({
                queryKey: characterKeys.sheet(campaignId),
            });
            void queryClient.invalidateQueries({
                queryKey: campaignKeys.dmRequests(campaignId),
            });
        },
        [GAME_CLOCK_EVENT]: (data) => {
            const { campaignId, gameMinutes } = data as GameClockEvent;

            const before = queryClient.getQueryData<{ gameMinutes: number }>(
                campaignKeys.clock(campaignId)
            );

            queryClient.setQueryData(campaignKeys.clock(campaignId), {
                gameMinutes,
            });

            // scales may recover by days, which no cached sheet can tell
            const newDay =
                !!before && daysCrossed(before.gameMinutes, gameMinutes) > 0;

            for (const [key, cached] of queryClient.getQueriesData({
                queryKey: characterKeys.sheet(campaignId),
            }))
                if (newDay || hasExpiredSheetEffects(cached, gameMinutes))
                    void queryClient.invalidateQueries({
                        queryKey: key,
                        exact: true,
                    });
        },
    });
}
