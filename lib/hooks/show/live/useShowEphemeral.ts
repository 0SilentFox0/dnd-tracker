'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
    addChunk,
    expireInk,
    type InkStroke,
    nextInkExpiry,
    withoutStored,
} from '@/lib/utils/show/layers/live-ink';
import type { LiveStroke, ShowEphemeral } from '@/types/show-layers';

type InkEvent = Extract<ShowEphemeral, { type: 'ink' }>;

export interface ShowEphemeralView {
    strokes: InkStroke[];
    strike: { n: number; layerId: string } | null;
    receive(e: ShowEphemeral): void;
    local(e: InkEvent): void;
}

export function useShowEphemeral(
    slideId: string | null,
    storedInk: readonly LiveStroke[] | undefined
): ShowEphemeralView {
    const [strokes, setStrokes] = useState<InkStroke[]>([]);

    const [strike, setStrike] = useState<ShowEphemeralView['strike']>(null);

    const slideRef = useRef(slideId);

    useEffect(() => {
        slideRef.current = slideId;
    });

    const ownIds = useRef(new Set<string>());

    const storedIds = useRef(new Set<string>());

    const [seenSlide, setSeenSlide] = useState(slideId);

    if (seenSlide !== slideId) {
        setSeenSlide(slideId);
        setStrokes([]);
        setStrike(null);
    }

    useEffect(() => ownIds.current.clear(), [slideId]);

    const storedCount = storedInk?.length ?? 0;

    const prevStored = useRef(storedCount);

    useEffect(() => {
        const ids = new Set(storedInk?.map((s) => s.id));

        storedIds.current = ids;

        setStrokes((prev) => {
            const wiped = prevStored.current > 0 && storedCount === 0;

            const next = wiped
                ? prev.filter((s) => s.mode === 'laser')
                : withoutStored(prev, ids);

            return next.length === prev.length ? prev : next;
        });
        prevStored.current = storedCount;
    }, [storedInk, storedCount]);

    useEffect(() => {
        const at = nextInkExpiry(strokes);

        if (at === null) return;

        const timer = setTimeout(
            () => setStrokes((prev) => expireInk(prev, Date.now())),
            Math.max(0, at - Date.now())
        );

        return () => clearTimeout(timer);
    }, [strokes]);

    const receive = useCallback((e: ShowEphemeral) => {
        if (e.slideId !== slideRef.current) return;

        if (e.type === 'strike') {
            setStrike((s) => ({ n: (s?.n ?? 0) + 1, layerId: e.layerId }));

            return;
        }

        if (ownIds.current.has(e.strokeId) || storedIds.current.has(e.strokeId))
            return;

        setStrokes((prev) => addChunk(prev, e, Date.now(), false));
    }, []);

    const local = useCallback((e: InkEvent) => {
        ownIds.current.add(e.strokeId);
        setStrokes((prev) => addChunk(prev, e, Date.now(), true));
    }, []);

    return { strokes, strike, receive, local };
}
