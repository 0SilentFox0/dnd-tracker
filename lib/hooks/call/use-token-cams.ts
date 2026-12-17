'use client';

import { useContext, useEffect, useMemo, useRef } from 'react';

import { CallCamerasContext } from './call-context';
import { callHotkeySuppressed } from './use-call-hotkey';

import { CALL_TOKEN_CAMS_KEY } from '@/lib/constants/call';
import { createStorageFlag, useStorageValue } from '@/lib/hooks/common';
import { shortcutBlocked } from '@/lib/hooks/common/shortcut-guard';
import {
    pickCameraTokens,
    type TokenCameraCandidate,
} from '@/lib/utils/call/token-camera';
import type { CallCameraFeed } from '@/types/call';

const flag = createStorageFlag('call-token-cams', true);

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
                callHotkeySuppressed() ||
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
    candidates: readonly TokenCameraCandidate[]
): ReadonlyMap<string, CallCameraFeed> {
    const feeds = useContext(CallCamerasContext);

    const enabled = useStorageValue(flag, true);

    const shown = useRef<ReadonlySet<string>>(new Set());

    return useMemo(() => {
        if (!enabled || !feeds.size) {
            shown.current = new Set();

            return NONE;
        }

        const dmUserId = [...feeds].find(([, feed]) => feed.isDM)?.[0] ?? null;

        const picked = pickCameraTokens(candidates, feeds, {
            dmUserId,
            previous: shown.current,
        });

        shown.current = new Set(picked.keys());

        return new Map(
            [...picked].flatMap(([id, userId]) => {
                const feed = feeds.get(userId);

                return feed ? [[id, feed] as const] : [];
            })
        );
    }, [enabled, feeds, candidates]);
}
