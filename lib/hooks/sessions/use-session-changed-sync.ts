'use client';

import { useQueryClient } from '@tanstack/react-query';

import { sessionKeys } from './keys';

import { useSessionUser } from '@/lib/hooks/auth';
import { usePusherChannel } from '@/lib/hooks/common';
import { notifyChannelName, SESSION_CHANGED_EVENT } from '@/lib/pusher/channels';
import type { SessionChangedEvent } from '@/types/campaign/sessions';

const isSessionChanged = (data: unknown): data is SessionChangedEvent =>
    typeof data === 'object' &&
    data !== null &&
    typeof (data as SessionChangedEvent).campaignId === 'string' &&
    typeof (data as SessionChangedEvent).sessionId === 'string' &&
    typeof (data as SessionChangedEvent).active === 'boolean';

export function useSessionChangedSync(
    campaignId: string,
    onChange?: (event: SessionChangedEvent) => void
): void {
    const queryClient = useQueryClient();

    const user = useSessionUser();

    usePusherChannel(user ? notifyChannelName(user.id) : null, {
        [SESSION_CHANGED_EVENT]: (data) => {
            if (!isSessionChanged(data) || data.campaignId !== campaignId)
                return;

            const event = data;

            void queryClient.invalidateQueries({
                queryKey: sessionKeys.all(campaignId),
            });

            onChange?.(event);
        },
    });
}
