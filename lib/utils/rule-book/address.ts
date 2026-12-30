import { blockOfChapter } from '@/lib/utils/rule-book/blocks';
import type { BookSectionId, BookSectionView } from '@/types/rule-book';

const HASH = '#book-';

/** `#book-<section>` or `#book-lore/<chapter>` */
export const addressOf = (section: BookSectionId, chapter?: string) =>
    `${HASH}${section}${chapter ? `/${chapter}` : ''}`;

export function placeOfAddress(
    sections: readonly BookSectionView[],
    hash: string
) {
    if (!hash.startsWith(HASH)) return undefined;

    const [id, chapter] = hash.slice(HASH.length).split('/');

    const section = sections.find((s) => s.id === id);

    return (
        section && {
            section: section.id,
            block: chapter ? blockOfChapter(section, chapter) : 0,
            atom: 0,
        }
    );
}
