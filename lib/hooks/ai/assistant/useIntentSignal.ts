'use client';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { ASSISTANT_POLLING } from './polling';

import { aiKeys } from '@/lib/hooks/ai/keys';
import { useSessionUser } from '@/lib/hooks/auth';
import { usePusherChannel } from '@/lib/hooks/common';
import {
    ASSISTANT_INTENTS_EVENT,
    notifyChannelName,
} from '@/lib/pusher/channels';

/** Asks for the intents again when a new one is stored; how often to ask anyway, rarely while that signal arrives */
export function useIntentSignal(campaignId: string): number {
    const client = useQueryClient();

    const user = useSessionUser();

    const [live, setLive] = useState(false);

    usePusherChannel(
        user ? notifyChannelName(user.id) : null,
        {
            [ASSISTANT_INTENTS_EVENT]: () =>
                void client.invalidateQueries({
                    queryKey: aiKeys.intentsRoot(campaignId),
                }),
        },
        {
            onSubscribed: () => setLive(true),
            onError: () => setLive(false),
        }
    );

    return live ? ASSISTANT_POLLING.intentsLiveMs : ASSISTANT_POLLING.intentsMs;
}
