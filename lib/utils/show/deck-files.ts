import type { Slide } from '@/types/show';

export const slideImageUrls = (slides: Pick<Slide, 'imageUrl'>[]): string[] =>
    slides.flatMap((s) => (s.imageUrl ? [s.imageUrl] : []));

export function removedSlideUrls(
    before: Pick<Slide, 'imageUrl'>[],
    after: Pick<Slide, 'imageUrl'>[],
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
