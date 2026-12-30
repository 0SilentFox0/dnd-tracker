import { richAtoms } from '@/lib/utils/common/book/rich-slice';
import type { RichNode } from '@/types/campaign/scenario';
import type { BookSectionView, RuleCard } from '@/types/rule-book';

export type CardPart =
    | { field: 'gist' | 'when' | 'example' }
    | { field: 'steps' | 'results'; index: number };

/** A rule of a section: where it stands among the blocks of the section */
export interface RuleEntry {
    block: number;
    title: string;
}

export type RuleBlock =
    | { kind: 'ribbon'; title: string }
    | { kind: 'contents'; entries: RuleEntry[]; columns: number }
    | { kind: 'chapter'; id: string; title: string }
    | { kind: 'card'; card: RuleCard }
    | { kind: 'node'; node: RichNode }
    | { kind: 'note'; text: string };

/** The fields of a card in the order they are read */
export function cardParts(card: RuleCard): CardPart[] {
    return [
        { field: 'gist' },
        ...(card.when ? [{ field: 'when' } as const] : []),
        ...(card.steps ?? []).map(
            (_, index) => ({ field: 'steps', index }) as const
        ),
        ...(card.results ?? []).map(
            (_, index) => ({ field: 'results', index }) as const
        ),
        ...(card.example ? [{ field: 'example' } as const] : []),
    ];
}

export function partText(card: RuleCard, part: CardPart): string {
    if (part.field === 'steps') return card.steps![part.index];

    if (part.field === 'results') {
        const { label, text } = card.results![part.index];

        return `${label}: ${text}`;
    }

    return card[part.field] ?? '';
}

export function blockAtoms(block: RuleBlock): number {
    switch (block.kind) {
        case 'node':
            return richAtoms(block.node);
        case 'card':
            return cardParts(block.card).length;
        case 'contents':
            return Math.ceil(block.entries.length / block.columns);
        default:
            return 1;
    }
}

export function sectionBlocks(
    section: BookSectionView,
    notes: readonly string[] = [],
    /** Columns of the list of rules, which is divided by rows */
    columns = 1
): RuleBlock[] {
    const body: RuleBlock[] =
        section.kind === 'cards'
            ? section.cards.map((card) => ({ kind: 'card', card }))
            : section.chapters.flatMap(({ id, title, doc }): RuleBlock[] => [
                  { kind: 'chapter', id, title },
                  ...doc.content.map(
                      (node): RuleBlock => ({ kind: 'node', node })
                  ),
              ]);

    const titled = body.flatMap((block, at) =>
        block.kind === 'chapter'
            ? [{ at, title: block.title }]
            : block.kind === 'card'
              ? [{ at, title: block.card.title }]
              : []
    );

    const contents: RuleBlock[] =
        titled.length > 1
            ? [
                  {
                      kind: 'contents',
                      columns,
                      // the ribbon and the list itself stand before the body
                      entries: titled.map(({ at, title }) => ({
                          block: at + 2,
                          title,
                      })),
                  },
              ]
            : [];

    return [
        { kind: 'ribbon', title: section.title },
        ...contents,
        ...body,
        ...notes.map((text): RuleBlock => ({ kind: 'note', text })),
    ];
}

/** The lore chapter a block belongs to */
export function chapterAt(blocks: readonly RuleBlock[], block: number) {
    for (let i = Math.min(block, blocks.length - 1); i >= 0; i--) {
        const found = blocks[i];

        if (found.kind === 'chapter') return found;
    }

    return undefined;
}

export const blockOfChapter = (section: BookSectionView, id: string) =>
    Math.max(
        0,
        sectionBlocks(section).findIndex(
            (block) => block.kind === 'chapter' && block.id === id
        )
    );

/** Named beside the number of a page that does not begin with the title of its chapter */
export const runningTitle = (blocks: readonly RuleBlock[], first: number) =>
    blocks[first]?.kind === 'chapter'
        ? undefined
        : chapterAt(blocks, first)?.title;
