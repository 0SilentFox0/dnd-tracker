import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    DECK_BYTES_MAX,
    MAX_SLIDES_PER_DECK,
} from '@/lib/constants/media/show';
import { cloneSlide } from '@/lib/utils/show/deck-draft';
import type { Slide } from '@/types/media/show';

export function appendCopies(
    target: Slide[],
    source: Slide[],
    ids: string[]
): { ok: true; slides: Slide[] } | { ok: false; message: string } {
    const wanted = new Set(ids);

    const copies = source.filter((s) => wanted.has(s.id)).map(cloneSlide);

    if (copies.length === 0)
        return { ok: false, message: API_ERRORS.SLIDE_NOT_FOUND };

    const slides = [...target, ...copies];

    if (slides.length > MAX_SLIDES_PER_DECK)
        return { ok: false, message: API_ERRORS.DECK_SLIDES_LIMIT };

    if (JSON.stringify(slides).length > DECK_BYTES_MAX)
        return { ok: false, message: 'show.validation.deckTooLarge' };

    return { ok: true, slides };
}
