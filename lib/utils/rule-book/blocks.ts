import { richAtoms, richText } from '@/lib/utils/common/book/rich-slice';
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
    | { kind: 'chapter'; title: string }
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

function partText(card: RuleCard, part: CardPart): string {
    if (part.field === 'steps') return card.steps![part.index];

    if (part.field === 'results') {
        const { label, text } = card.results![part.index];

        return `${label}: ${text}`;
    }

    return card[part.field] ?? '';
}

/** The searchable text of each part of a block; its length is the number of parts */
export function partTexts(block: RuleBlock): string[] {
    switch (block.kind) {
        case 'card': {
            const { card } = block;

            const [first, ...rest] = cardParts(card).map((p) =>
                partText(card, p)
            );

            return [[card.title, card.who, first].filter(Boolean).join(' '), ...rest];
        }

        case 'node': {
            const count = richAtoms(block.node);

            const whole = richText(block.node);

            return Array.from({ length: count }, (_, i) =>
                i === 0 ? whole : ''
            );
        }

        case 'chapter':
        case 'ribbon':
            return [block.title];
        case 'note':
            return [block.text];
        case 'contents':
            return Array.from(
                { length: Math.ceil(block.entries.length / block.columns) },
                () => ''
            );
    }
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
            : section.chapters.flatMap(({ title, doc }): RuleBlock[] => [
                  { kind: 'chapter', title },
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
