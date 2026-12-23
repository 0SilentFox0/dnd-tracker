'use client';

import { useCallback, useRef, useState } from 'react';

import type { FrameInfo } from '../gestures/context';

import type { Rect, Size } from '@/lib/utils/show/layers/geometry';

export const aspectOf = (frame: FrameInfo | null) =>
    frame ? frame.natural.width / frame.natural.height : 1;

const sameFrame = (a: FrameInfo, b: FrameInfo) =>
    a.natural.width === b.natural.width &&
    a.natural.height === b.natural.height &&
    a.rect.left === b.rect.left &&
    a.rect.top === b.rect.top &&
    a.rect.width === b.rect.width &&
    a.rect.height === b.rect.height;

/** Where the slide image sits on the canvas: a ref for the gestures, the aspect for the render. */
export function useImageFrame() {
    const ref = useRef<FrameInfo | null>(null);

    const [info, setInfo] = useState<FrameInfo | null>(null);

    const onFrame = useCallback((rect: Rect | null, natural: Size | null) => {
        const next = rect && natural ? { rect, natural } : null;

        if (ref.current && next && sameFrame(ref.current, next)) return;

        ref.current = next;
        setInfo(next);
    }, []);

    return { ref, aspect: aspectOf(info), onFrame };
}
