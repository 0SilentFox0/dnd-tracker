'use client';

import { useEffect, useState } from 'react';

import { SLIDE_CROSSFADE_MS } from '@/lib/constants/media/show';
import type { Slide } from '@/types/media/show';

interface SlideLayer {
    slide: Slide;
    key: string;
    role: 'top' | 'under' | 'ending';
}

interface Stack {
    seq: number;
    top: { slide: Slide; key: string } | null;
    under: { slide: Slide; key: string } | null;
}

const SETTLE_MS = SLIDE_CROSSFADE_MS + 100;

const sameFace = (a: Slide, b: Slide) =>
    a.imageUrl || b.imageUrl ? a.imageUrl === b.imageUrl : a.id === b.id;

function advance(stack: Stack, slide: Slide | null): Stack {
    if (!slide && !stack.top) return stack;

    if (slide && stack.top && sameFace(slide, stack.top.slide))
        return slide === stack.top.slide
            ? stack
            : { ...stack, top: { slide, key: stack.top.key } };

    const seq = stack.seq + 1;

    return {
        seq,
        top: slide && { slide, key: `${slide.imageUrl ?? slide.id}#${seq}` },
        under: stack.top,
    };
}

export function useSlideLayers(slide: Slide | null): SlideLayer[] {
    const [stack, setStack] = useState<Stack>(() =>
        advance({ seq: 0, top: null, under: null }, slide)
    );

    const next = advance(stack, slide);

    if (next !== stack) setStack(next);

    const { seq } = next;

    useEffect(() => {
        if (seq === 0) return;

        const timer = setTimeout(
            () => setStack((s) => (s.seq === seq ? { ...s, under: null } : s)),
            SETTLE_MS
        );

        return () => clearTimeout(timer);
    }, [seq]);

    const layers: SlideLayer[] = [];

    if (next.under)
        layers.push({ ...next.under, role: next.top ? 'under' : 'ending' });

    if (next.top) layers.push({ ...next.top, role: 'top' });

    return layers;
}
