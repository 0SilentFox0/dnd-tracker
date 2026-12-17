'use client';

import { useQueryClient } from '@tanstack/react-query';

import { sessionKeys } from './keys';

import { useSessionUser } from '@/lib/hooks/auth';
import { usePusherChannel } from '@/lib/hooks/common';
import { notifyChannelName, SESSION_CHANGED_EVENT } from '@/lib/pusher/channels';
import type { SessionChangedEvent } from '@/types/sessions';

export function useSessionChangedSync(
    campaignId: string,
    onChange?: (event: SessionChangedEvent) => void
): void {
    const queryClient = useQueryClient();

    const user = useSessionUser();

    usePusherChannel(user ? notifyChannelName(user.id) : null, {
        [SESSION_CHANGED_EVENT]: (data) => {
            const event = data as SessionChangedEvent;

            if (event.campaignId !== campaignId) return;

            void queryClient.invalidateQueries({
                queryKey: sessionKeys.all(campaignId),
            });

            onChange?.(event);
        },
    });
}
