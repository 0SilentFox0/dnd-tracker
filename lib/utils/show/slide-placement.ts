import { nextVisibleSlide } from './slide-nav';

import { SHOW_TRAIL_MAX } from '@/lib/constants/media/show';
import { initPuzzle } from '@/lib/utils/puzzle/puzzle-command';
import { samePuzzleSpec } from '@/lib/utils/show/same-slide';
import type { ShowState, Slide, SlideTrailEntry } from '@/types/media/show';

export const slideAt = (slides: Slide[], index: number) => {
    const next = nextVisibleSlide(slides, index);

    return {
        slide: slides[index],
        nextImageUrl: next && !next.audience ? (next.imageUrl ?? null) : null,
    };
};

/** The assembled pieces survive as long as the same puzzle stays on the stage. */
export function puzzleOf(
    prev: ShowState | null,
    slide: Slide
): Pick<ShowState, 'puzzle'> {
    if (
        prev?.puzzle &&
        prev.slide?.id === slide.id &&
        samePuzzleSpec(prev.slide.puzzle, slide.puzzle)
    )
        return { puzzle: prev.puzzle };

    return slide.kind === 'puzzle' && slide.puzzle
        ? { puzzle: initPuzzle(slide.puzzle) }
        : {};
}

export function nextTrail(
    trail: SlideTrailEntry[] | undefined,
    slide: Slide
): SlideTrailEntry[] {
    const { kind, puzzle: _puzzle, ...rest } = slide;

    const entry = { slide: kind === 'text' ? { ...rest, kind } : rest };

    if (!slide.audience) return [entry];

    return [
        ...(trail ?? []).filter((e) => e.slide.id !== slide.id),
        entry,
    ].slice(-SHOW_TRAIL_MAX);
}
