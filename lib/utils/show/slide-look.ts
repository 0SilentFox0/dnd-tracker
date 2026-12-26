import type { Slide, SlideKenBurns } from '@/types/media/show';

export interface SlideLook {
    fit: 'contain' | 'cover';
    focus: { x: number; y: number };
    kenBurns: SlideKenBurns | null;
    caption: {
        pos: 'bottom' | 'top' | 'center';
        align: 'start' | 'center' | 'end';
        scrim: boolean;
    };
}

export const isImageSlide = (s: Slide) => !s.kind && !!s.imageUrl;

export const lookOf = (slide: Slide): SlideLook => ({
    fit: slide.fit ?? 'contain',
    focus: slide.focus ?? { x: 0.5, y: 0.5 },
    kenBurns: slide.kenBurns ?? null,
    caption: {
        pos: slide.captionStyle?.pos ?? 'bottom',
        align: slide.captionStyle?.align ?? 'center',
        scrim: slide.captionStyle?.scrim ?? true,
    },
});

export function normalizeLook(slide: Slide): Slide {
    const next: Slide = { ...slide };

    if (next.fit !== 'cover') delete next.focus;

    if (next.focus && next.focus.x === 0.5 && next.focus.y === 0.5)
        delete next.focus;

    if (next.captionStyle) {
        const style = Object.fromEntries(
            Object.entries(next.captionStyle).filter(([, v]) => v !== undefined)
        );

        if (Object.keys(style).length) next.captionStyle = style;
        else delete next.captionStyle;
    }

    return next;
}
