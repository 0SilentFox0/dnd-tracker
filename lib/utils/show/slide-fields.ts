import type { Slide } from '@/types/media/show';

export interface Fields {
    title: string;
    caption: string;
    text: string;
    notes: string;
    trackId: Slide['trackId'];
    puzzle: Slide['puzzle'];
    audience: Slide['audience'];
}

export const fieldsOf = (slide: Slide): Fields => ({
    title: slide.title ?? '',
    caption: slide.caption ?? '',
    text: slide.text ?? '',
    notes: slide.notes ?? '',
    trackId: slide.trackId,
    puzzle: slide.puzzle,
    audience: slide.audience,
});

export const isValid = (f: Fields, isText: boolean) =>
    f.audience?.length !== 0 && !(isText && !f.text.trim());

export const toPatch = (f: Fields, isText: boolean) => ({
    title: f.title.trim(),
    caption: f.caption.trim(),
    text: isText ? f.text.trim() : undefined,
    notes: f.notes.trim(),
    trackId: f.trackId,
    puzzle: f.puzzle,
    audience: f.audience,
});

export const patchOf = (change: Partial<Fields>, next: Fields, isText: boolean) =>
    Object.fromEntries(
        Object.entries(toPatch(next, isText)).filter(([k]) => k in change)
    );
