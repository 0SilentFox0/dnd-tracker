import type { PuzzleSpec, Slide } from '@/types/show';

export const samePuzzleSpec = (a?: PuzzleSpec, b?: PuzzleSpec) =>
    a === b ||
    (!!a &&
        !!b &&
        a.cut === b.cut &&
        a.count === b.count &&
        a.seed === b.seed &&
        a.imageWidth === b.imageWidth &&
        a.imageHeight === b.imageHeight);

const sameJson = (a: unknown, b: unknown) =>
    a === b || JSON.stringify(a) === JSON.stringify(b);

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
    sameJson(a.focus, b.focus) &&
    sameJson(a.captionStyle, b.captionStyle) &&
    sameJson(a.layers, b.layers) &&
    sameJson(a.audience, b.audience) &&
    samePuzzleSpec(a.puzzle, b.puzzle);
