import { publicSlideFace } from '@/lib/utils/show/layers/visibility';
import type { ShowState, Slide } from '@/types/show';

export type StageMode =
    | 'cover'
    | 'world'
    | 'puzzle'
    | 'text'
    | 'slide'
    | 'waiting';

export const showsCover = (show: ShowState | null) =>
    !show?.slide || !!show.curtain;

export const visibleSlide = (show: ShowState | null): Slide | null =>
    showsCover(show) ? (show?.cover?.slide ?? null) : (show?.slide ?? null);

export function stageMode(show: ShowState | null): StageMode {
    if (show?.curtain) return 'cover';

    if (show?.world) return 'world';

    if (show?.slide?.kind === 'puzzle') return 'puzzle';

    if (show?.slide?.kind === 'text') return 'text';

    return show?.slide ? 'slide' : 'waiting';
}

const sees = (slide: Slide, heroIds: readonly string[]) =>
    !slide.audience || slide.audience.some((id) => heroIds.includes(id));

export const isRestricted = (show: ShowState | null): boolean =>
    !!show?.slide?.audience;

export function scrubSlide(slide: Slide): Slide {
    const { notes: _notes, hidden: _hidden, ...rest } = slide;

    return publicSlideFace(rest);
}

export function toClientShow(show: ShowState): ShowState {
    const { trail: _trail, ...client } = show;

    return {
        ...client,
        ...(client.slide && { slide: scrubSlide(client.slide) }),
        ...(client.cover && {
            cover: { ...client.cover, slide: scrubSlide(client.cover.slide) },
        }),
    };
}

const publicSlide = ({ audience: _audience, ...slide }: Slide): Slide =>
    scrubSlide(slide);

export function playerShowView(
    show: ShowState,
    heroIds: readonly string[]
): ShowState {
    const client = toClientShow(show);

    const current = show.slide;

    if (!current || sees(current, heroIds))
        return current ? { ...client, slide: publicSlide(current) } : client;

    const trail = show.trail ?? [];

    const fallbackAt = trail.findLastIndex((e) => sees(e.slide, heroIds));

    const skipped = [
        current,
        ...trail.slice(fallbackAt + 1).map((e) => e.slide),
    ];

    const hiddenTrack =
        show.audio?.trackId &&
        skipped.some((s) => s.trackId === show.audio?.trackId);

    const { puzzle: _puzzle, ...rest } = client;

    return {
        ...rest,
        slide: fallbackAt === -1 ? null : publicSlide(trail[fallbackAt].slide),
        nextImageUrl: null,
        audio: hiddenTrack ? null : show.audio,
    };
}
