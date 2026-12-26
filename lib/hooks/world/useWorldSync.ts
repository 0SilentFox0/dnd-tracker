'use client';

import { useEffect, useRef } from 'react';
import { type QueryKey, useQueryClient } from '@tanstack/react-query';

import { worldKeys } from './keys';
import { patchView } from './view-patch';

import { useSessionUser } from '@/lib/hooks/auth';
import { usePusherChannel } from '@/lib/hooks/common';
import { notifyChannelName, WORLD_CHANGED_EVENT } from '@/lib/pusher/channels';
import { worldViewEventSchema } from '@/lib/schemas/campaign/world-events';
import type {
    WorldChangedEvent,
    WorldView,
    WorldViewEvent,
} from '@/types/campaign/world';

const THROTTLE_MS = 1000;

const covers = (wide: QueryKey, key: QueryKey) =>
    wide.length < key.length && wide.every((part, i) => part === key[i]);

/** Trailing: a series of events ends in one refetch per key, and a wider key swallows the narrower ones. */
function useThrottledInvalidation() {
    const queryClient = useQueryClient();

    const pending = useRef(new Map<string, QueryKey>());

    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(
        () => () => {
            if (timer.current) clearTimeout(timer.current);
        },
        []
    );

    const flush = () => {
        const keys = [...pending.current.values()];

        timer.current = null;
        pending.current.clear();

        for (const queryKey of keys)
            if (!keys.some((wide) => covers(wide, queryKey)))
                void queryClient.invalidateQueries({ queryKey });
    };

    return {
        later: (keys: QueryKey[]) => {
            for (const key of keys)
                pending.current.set(JSON.stringify(key), key);

            timer.current ??= setTimeout(flush, THROTTLE_MS);
        },
        now: (key: QueryKey) => {
            pending.current.delete(JSON.stringify(key));

            for (const [id, other] of pending.current)
                if (covers(key, other)) pending.current.delete(id);

            void queryClient.invalidateQueries({ queryKey: key });
        },
    };
}

/**
 * The viewer's own world events come to their private channel. The shared show channel still carries
 * the old signal: from a server of the previous release it means "read everything again".
 */
export function useWorldSync(campaignId: string, enabled: boolean) {
    const queryClient = useQueryClient();

    const user = useSessionUser();

    const { later, now } = useThrottledInvalidation();

    const lastSharedSeq = useRef<number | null>(null);

    const lastSeqOf = useRef(new Map<string, number>());

    const journalKeys = [
        worldKeys.log(campaignId),
        worldKeys.trailAll(campaignId),
    ];

    const mapTreeKeys = [
        worldKeys.viewAll(campaignId),
        worldKeys.mapAll(campaignId),
        worldKeys.maps(campaignId),
    ];

    const applyView = (
        seq: number,
        { mapId, patch }: NonNullable<WorldViewEvent['view']>
    ) => {
        if (mapId === null) return later(mapTreeKeys);

        const key = worldKeys.view(campaignId, mapId);

        const inOrder = seq > (lastSeqOf.current.get(mapId) ?? 0);

        if (inOrder) lastSeqOf.current.set(mapId, seq);

        const state = queryClient.getQueryState<WorldView>(key);

        // an answer on its way or already marked stale may be older or newer than the patch
        if (
            patch &&
            inOrder &&
            state?.data &&
            state.fetchStatus === 'idle' &&
            !state.isInvalidated
        )
            queryClient.setQueryData<WorldView>(
                key,
                (view) => view && patchView(view, patch)
            );
        else
            later([
                worldKeys.viewsOf(campaignId, mapId),
                worldKeys.map(campaignId, mapId),
            ]);
    };

    usePusherChannel(
        enabled && user ? notifyChannelName(user.id) : null,
        {
            [WORLD_CHANGED_EVENT]: (data) => {
                const parsed = worldViewEventSchema.safeParse(data);

                if (!parsed.success || parsed.data.campaignId !== campaignId)
                    return;

                const { seq, view, journal } = parsed.data;

                if (view) applyView(seq, view);

                if (journal) later(journalKeys);
            },
        },
        // the show channel usually subscribes after this one and catches up for both
        { onSubscribed: () => later([worldKeys.viewAll(campaignId)]) }
    );

    return {
        onSharedEvent: (data: unknown) => {
            const event = data as Partial<WorldChangedEvent> | null;

            if (
                typeof event?.seq !== 'number' ||
                event.targeted ||
                event.seq === lastSharedSeq.current
            )
                return;

            lastSharedSeq.current = event.seq;
            later([...mapTreeKeys, ...journalKeys]);
        },
        catchUp: () => now(worldKeys.viewAll(campaignId)),
    };
}
