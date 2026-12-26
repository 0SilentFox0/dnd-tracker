'use client';

import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { sessionKeys } from './keys';

import { ApiError } from '@/lib/api/client';
import { endSession } from '@/lib/api/sessions';
import { SESSION_IDLE_MINUTES } from '@/lib/constants/campaign/sessions';
import { useSessionUser } from '@/lib/hooks/auth';
import { usePusherChannel } from '@/lib/hooks/common';
import { worldKeys } from '@/lib/hooks/world/keys';
import {
    notifyChannelName,
    SESSION_CHANGED_EVENT,
} from '@/lib/pusher/channels';

const CHECK_MS = 60_000;

const lastActivityOf = (error: unknown): number | null => {
    if (!(error instanceof ApiError) || error.status !== 409) return null;

    const at = (error.body as { lastActivityAt?: string } | undefined)
        ?.lastActivityAt;

    const ms = at ? Date.parse(at) : NaN;

    return Number.isNaN(ms) ? null : ms;
};

export function useSessionIdleWatch(
    campaignId: string,
    session: { id: string; startedAt: string } | null,
    callParticipants = 0
): void {
    const queryClient = useQueryClient();

    const user = useSessionUser();

    const sessionId = session?.id ?? null;

    const startedAt = session?.startedAt ?? null;

    const lastSeen = useRef(0);

    const ending = useRef(false);

    const inCall = useRef(callParticipants > 0);

    useEffect(() => {
        inCall.current = callParticipants > 0;
    }, [callParticipants]);

    useEffect(() => {
        lastSeen.current = Math.max(
            startedAt ? Date.parse(startedAt) : 0,
            lastSeen.current
        );
    }, [sessionId, startedAt]);

    const touch = () => {
        lastSeen.current = Date.now();
    };

    usePusherChannel(user ? notifyChannelName(user.id) : null, {
        [SESSION_CHANGED_EVENT]: touch,
    });

    useEffect(
        () =>
            queryClient.getMutationCache().subscribe((event) => {
                if (event.type === 'updated' && event.action.type === 'success')
                    touch();
            }),
        [queryClient]
    );

    useEffect(() => {
        if (!sessionId) return;

        const timer = setInterval(() => {
            if (inCall.current) touch();

            const idleMs = SESSION_IDLE_MINUTES * 60_000;

            if (ending.current || Date.now() - lastSeen.current < idleMs)
                return;

            ending.current = true;

            endSession(campaignId, sessionId, 'idle')
                .then(() =>
                    Promise.all([
                        queryClient.invalidateQueries({
                            queryKey: sessionKeys.all(campaignId),
                        }),
                        queryClient.invalidateQueries({
                            queryKey: worldKeys.sessions(campaignId),
                        }),
                    ])
                )
                .catch((error: unknown) => {
                    const seen = lastActivityOf(error);

                    if (seen !== null)
                        lastSeen.current = Math.max(lastSeen.current, seen);
                })
                .finally(() => {
                    ending.current = false;
                });
        }, CHECK_MS);

        return () => clearInterval(timer);
    }, [campaignId, sessionId, queryClient]);
}
