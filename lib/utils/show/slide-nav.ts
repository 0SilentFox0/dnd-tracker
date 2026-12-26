import type { Slide } from '@/types/media/show';

export function stepIndex(slides: Slide[], at: number, dir: -1 | 1): number {
    for (let i = at + dir; i >= 0 && i < slides.length; i += dir)
        if (!slides[i].hidden) return i;

    return at;
}

export function firstVisibleIndex(slides: Slide[]): number {
    if (slides.length === 0) return -1;

    const i = slides.findIndex((s) => !s.hidden);

    return i === -1 ? 0 : i;
}

export function nextVisibleSlide(slides: Slide[], at: number): Slide | null {
    const i = stepIndex(slides, at, 1);

    return i === at ? null : slides[i];
}
