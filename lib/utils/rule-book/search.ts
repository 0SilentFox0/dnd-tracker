import { richAtoms, richText, sliceRich } from '@/lib/utils/common/book/rich-slice';
import { partTexts, sectionBlocks } from '@/lib/utils/rule-book/blocks';
import type { BookSectionId, BookSectionView } from '@/types/rule-book';

export interface BookHit {
    section: BookSectionId;
    block: number;
    atom: number;
    title: string;
}

const MIN_QUERY = 2;

const MAX_HITS = 20;

/** One hit per card or lore block, at the first part that holds the query; title matches first */
export function searchBook(
    sections: readonly BookSectionView[],
    query: string
): BookHit[] {
    const needle = query.trim().toLocaleLowerCase();

    if (needle.length < MIN_QUERY) return [];

    const has = (text: string) => text.toLocaleLowerCase().includes(needle);

    const titled: BookHit[] = [];

    const hits: BookHit[] = [];

    for (const section of sections) {
        let title = section.title;

        for (const [index, block] of sectionBlocks(section).entries()) {
            if (block.kind === 'chapter') title = block.title;

            if (block.kind === 'card') title = block.card.title;

            if (
                block.kind === 'ribbon' ||
                block.kind === 'contents' ||
                block.kind === 'note'
            )
                continue;

            let atom = -1;

            if (block.kind === 'node') {
                if (has(richText(block.node))) {
                    const count = richAtoms(block.node);

                    atom = Math.max(
                        0,
                        Array.from({ length: count }, (_, i) =>
                            has(richText(sliceRich(block.node, i, i + 1)))
                        ).indexOf(true)
                    );
                }
            } else {
                atom = partTexts(block).findIndex(has);
            }

            if (atom < 0) continue;

            const named =
                (block.kind === 'card' && has(block.card.title)) ||
                (block.kind === 'chapter' && has(block.title));

            (named ? titled : hits).push({
                section: section.id,
                block: index,
                atom,
                title,
            });
        }
    }

    return [...titled, ...hits].slice(0, MAX_HITS);
}
