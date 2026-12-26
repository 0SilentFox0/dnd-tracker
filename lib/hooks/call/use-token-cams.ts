'use client';

import { useContext, useEffect, useMemo, useState } from 'react';

import { CallCamerasContext } from './call-context';

import { CALL_TOKEN_CAMS_KEY } from '@/lib/constants/media/call';
import {
    createStorageFlag,
    shortcutBlocked,
    singleKeysSuppressed,
    useStorageValue,
} from '@/lib/hooks/common';
import {
    pickCameraTokens,
    type TokenCameraCandidate,
} from '@/lib/utils/call/token-camera';
import type { CallCameraFeed } from '@/types/media/call';

const flag = createStorageFlag('call-token-cams', true);

const NO_IDS: ReadonlySet<string> = new Set();

const NO_PICKS: ReadonlyMap<string, string> = new Map();

const NONE: ReadonlyMap<string, CallCameraFeed> = new Map();

export function useTokenCams() {
    const enabled = useStorageValue(flag, true);

    const available = useContext(CallCamerasContext).size > 0;

    return {
        enabled,
        available,
        toggle: () => flag.set(!flag.get()),
    };
}

export function useTokenCamsHotkey(active: boolean): void {
    useEffect(() => {
        if (!active) return;

        const onKey = (e: KeyboardEvent) => {
            if (
                e.code !== CALL_TOKEN_CAMS_KEY ||
                e.repeat ||
                singleKeysSuppressed() ||
                shortcutBlocked(e)
            )
                return;

            flag.set(!flag.get());
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [active]);
}

/** participant id -> feed for the tokens that may show a live camera. */
export function useTokenCameraFeeds(
    candidates:
        | readonly TokenCameraCandidate[]
        | (() => readonly TokenCameraCandidate[]),
    activeId: string | null = null
): ReadonlyMap<string, CallCameraFeed> {
    const feeds = useContext(CallCamerasContext);

    const enabled = useStorageValue(flag, true);

    const [shown, setShown] = useState<ReadonlySet<string>>(NO_IDS);

    const dmUserId = useMemo(
        () => [...feeds].find(([, feed]) => feed.isDM)?.[0] ?? null,
        [feeds]
    );

    const picked = useMemo(() => {
        if (!enabled || !feeds.size) return NO_PICKS;

        return pickCameraTokens(
            typeof candidates === 'function' ? candidates() : candidates,
            feeds,
            {
            dmUserId,
            activeId,
                previous: shown,
            }
        );
    }, [enabled, feeds, dmUserId, candidates, activeId, shown]);

    if (
        picked.size !== shown.size ||
        [...picked.keys()].some((id) => !shown.has(id))
    )
        setShown(new Set(picked.keys()));

    return useMemo(() => {
        if (!picked.size) return NONE;

        return new Map(
            [...picked].flatMap(([id, userId]) => {
                const feed = feeds.get(userId);

                return feed ? [[id, feed] as const] : [];
            })
        );
    }, [picked, feeds]);
}
