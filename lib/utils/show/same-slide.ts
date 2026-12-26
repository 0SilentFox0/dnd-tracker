import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import type { PuzzleSpec, Slide } from '@/types/media/show';

export const samePuzzleSpec = (a?: PuzzleSpec, b?: PuzzleSpec) =>
    a === b ||
    (!!a &&
        !!b &&
        a.cut === b.cut &&
        a.count === b.count &&
        a.seed === b.seed &&
        a.imageWidth === b.imageWidth &&
        a.imageHeight === b.imageHeight);

export const sameSlideContent = (a: Slide | null, b: Slide) =>
    !!a &&
    a.id === b.id &&
    a.imageUrl === b.imageUrl &&
    a.title === b.title &&
    a.caption === b.caption &&
    a.text === b.text &&
    a.trackId === b.trackId &&
    a.kind === b.kind &&
    a.notes === b.notes &&
    a.hidden === b.hidden &&
    a.fit === b.fit &&
    a.kenBurns === b.kenBurns &&
    jsonEqual(a.focus, b.focus) &&
    jsonEqual(a.captionStyle, b.captionStyle) &&
    jsonEqual(a.layers, b.layers) &&
    jsonEqual(a.audience, b.audience) &&
    samePuzzleSpec(a.puzzle, b.puzzle);
