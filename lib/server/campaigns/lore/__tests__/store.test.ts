import { describe, expect, it, vi } from 'vitest';

import { loreForPlayers } from '../store';

import { makeT } from '@/lib/i18n/test/mock-t';
import type { LoreChapter } from '@/types/campaign/lore';
import type { RichNode } from '@/types/campaign/scenario';

vi.mock('@/lib/db', () => ({ prisma: {} }));

const text = (value: string, secret = false): RichNode => ({
    type: 'paragraph',
    content: [
        {
            type: 'text',
            text: value,
            ...(secret && { marks: [{ type: 'secret' as const }] }),
        },
    ],
});

const chapter = (
    id: string,
    content: RichNode[],
    rest: Partial<LoreChapter> = {}
): LoreChapter => ({
    id,
    title: `Title ${id}`,
    doc: { type: 'doc', content },
    ...rest,
});

const view = (chapters: LoreChapter[]) =>
    loreForPlayers({ chapters, version: 1 }, makeT());

describe('loreForPlayers', () => {
    it('drops secret text and the title of a chapter it empties', () => {
        const json = JSON.stringify(
            view([
                chapter('a', [text('open'), text('HIDDEN PHRASE', true)]),
                chapter('b', [text('HIDDEN PHRASE', true)], {
                    title: 'HIDDEN TITLE',
                }),
                chapter('c', []),
            ])
        );

        expect(json).toContain('open');
        expect(json).not.toContain('HIDDEN');
        expect(json).not.toContain('Title c');
    });

    it('keeps a chapter that holds only a picture', () => {
        const image: RichNode = {
            type: 'image',
            attrs: { src: 'https://cdn/a.webp' },
        };

        expect(view([chapter('a', [image])])).toEqual([
            {
                id: 'a',
                title: 'Title a',
                doc: { type: 'doc', content: [image] },
            },
        ]);
    });

    it('translates the title of a template chapter nobody renamed', () => {
        const [untitled, renamed] = view([
            chapter('world', [text('x')], { template: 'world', title: '' }),
            chapter('history', [text('x')], { template: 'history' }),
        ]);

        expect(untitled.title).toContain('ruleBook.lore.templates.world');
        expect(renamed.title).toBe('Title history');
    });
});
