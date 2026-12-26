import type { Slide } from '@/types/media/show';

type FileSlide = Pick<Slide, 'imageUrl' | 'layers'>;

const overlayUrls = (slide: FileSlide): string[] =>
    (slide.layers ?? []).flatMap((l) =>
        l.type === 'image' && l.src.kind === 'upload' ? [l.src.url] : []
    );

export const slideImageUrls = (slides: FileSlide[]): string[] =>
    slides.flatMap((s) => [
        ...(s.imageUrl ? [s.imageUrl] : []),
        ...overlayUrls(s),
    ]);

/** Files the screen still draws: the current slide and the curtain cover, which outlive their deck. */
export const shownImageUrls = (
    show: { slide: FileSlide | null; cover?: { slide: FileSlide } } | null
): string[] =>
    slideImageUrls(
        [show?.slide, show?.cover?.slide].filter((s): s is FileSlide => !!s)
    );

export function mapSlideUrls(
    slide: Slide,
    map: (url: string) => string
): Slide {
    const layers = slide.layers?.map((l) =>
        l.type === 'image' && l.src.kind === 'upload'
            ? { ...l, src: { ...l.src, url: map(l.src.url) } }
            : l
    );

    return {
        ...slide,
        ...(slide.imageUrl && { imageUrl: map(slide.imageUrl) }),
        ...(layers && { layers }),
    };
}

export function removedSlideUrls(
    before: FileSlide[],
    after: FileSlide[],
    keep: Iterable<string>
): string[] {
    const kept = new Set([...slideImageUrls(after), ...keep]);

    return [...new Set(slideImageUrls(before))].filter((url) => !kept.has(url));
}

const ICON_TYPES = new Set(['image/x-icon', 'image/vnd.microsoft.icon']);

export function isUnsupportedSlideFile(
    file: Pick<File, 'name' | 'type'>
): boolean {
    if (ICON_TYPES.has(file.type) || /\.ico$/i.test(file.name)) return true;

    return file.type !== '' && !file.type.startsWith('image/');
}

export function takeWithinLimit<T>(
    picked: T[],
    count: number,
    max: number
): { files: T[]; cut: boolean } {
    const files = picked.slice(0, Math.max(max - count, 0));

    return { files, cut: files.length < picked.length };
}
