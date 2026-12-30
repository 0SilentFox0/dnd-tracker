import { matchesOf } from '@/lib/utils/common/book/find-ranges';
import { richAtoms, richText, sliceRich } from '@/lib/utils/common/book/rich-slice';
import type { RuleBlock } from '@/lib/utils/rule-book/blocks';
import { cardParts, partText, sectionBlocks } from '@/lib/utils/rule-book/blocks';
import type { BookSectionId, BookSectionView } from '@/types/rule-book';

export interface Snippet {
    before: string;
    match: string;
    after: string;
}

/** One rule or lore chapter that holds the query, at its first match */
export interface BookHit {
    section: BookSectionId;
    block: number;
    atom: number;
    title: string;
    /** Matches in the whole rule or chapter */
    count: number;
    snippet?: Snippet;
}

const MIN_QUERY = 2;

const MAX_HITS = 20;

const BEFORE = 24;

const AFTER = 56;

const flat = (text: string) => text.replace(/\s+/g, ' ').trim();

function snippetOf(text: string, at: number, length: number): Snippet {
    const from = Math.max(0, at - BEFORE);

    const to = at + length + AFTER;

    const head = text.slice(from, at);

    const tail = text.slice(at + length, to);

    // cut at a word, never in the middle of one
    return {
        before: from ? `…${head.slice(head.indexOf(' ') + 1)}` : head,
        match: text.slice(at, at + length),
        after:
            to < text.length
                ? `${tail.slice(0, Math.max(0, tail.lastIndexOf(' ')))}…`
                : tail,
    };
}

/** The readable passages of a block, without its title */
function passagesOf(block: RuleBlock): string[] {
    if (block.kind === 'node') return [richText(block.node)];

    if (block.kind !== 'card') return [];

    const [first, ...rest] = cardParts(block.card).map((part) =>
        partText(block.card, part)
    );

    return [[block.card.who, first].filter(Boolean).join(' '), ...rest];
}

/** The part of the block to turn to, when the match stands in `passage` */
function atomOf(block: RuleBlock, passage: number, has: (t: string) => boolean) {
    if (block.kind !== 'node') return passage;

    const found = Array.from({ length: richAtoms(block.node) }, (_, i) =>
        has(flat(richText(sliceRich(block.node, i, i + 1))))
    ).indexOf(true);

    return Math.max(0, found);
}

/** One hit per card or lore chapter; those found by title come first */
export function searchBook(
    sections: readonly BookSectionView[],
    query: string
): BookHit[] {
    const needle = flat(query);

    if (needle.length < MIN_QUERY) return [];

    const has = (text: string) => matchesOf(text, needle).length > 0;

    const titled: BookHit[] = [];

    const others: BookHit[] = [];

    for (const section of sections) {
        let hit: BookHit | undefined;

        let title = section.title;

        const found = (block: number, atom: number, into = others) => {
            if (!hit) into.push((hit = { section: section.id, block, atom, title, count: 0 }));

            return hit;
        };

        for (const [index, block] of sectionBlocks(section).entries()) {
            if (block.kind === 'chapter' || block.kind === 'card') {
                hit = undefined;
                title =
                    block.kind === 'card' ? block.card.title : block.title;

                if (has(title)) found(index, 0, titled).count += 1;
            }

            passagesOf(block).forEach((passage, i) => {
                const text = flat(passage);

                const matches = matchesOf(text, needle);

                if (!matches.length) return;

                const [from, to] = matches[0];

                const row = found(index, atomOf(block, i, has));

                row.count += matches.length;
                row.snippet ??= snippetOf(text, from, to - from);
            });
        }
    }

    return [...titled, ...others].slice(0, MAX_HITS);
}
