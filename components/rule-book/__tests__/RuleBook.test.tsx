// @vitest-environment happy-dom
import {
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BookBlockView } from '@/components/rule-book/BookBlockView';
import { BookTable } from '@/components/rule-book/BookTable';
import { RuleBook } from '@/components/rule-book/RuleBook';
import type { RichNode } from '@/types/campaign/scenario';
import type { BookSectionView } from '@/types/rule-book';

const sections: BookSectionView[] = [
    {
        id: 'system',
        title: 'System',
        kind: 'cards',
        cards: [{ title: 'Base', gist: 'Plain rules', exact: ['d20 + mod'] }],
    },
    {
        id: 'mechanics',
        title: 'Mechanics',
        kind: 'cards',
        cards: [{ title: 'Panic', gist: 'You freeze', when: 'On your turn' }],
    },
];

const shown = () =>
    screen.getByRole('heading', { level: 1 }).textContent ?? '';

afterEach(() => {
    cleanup();
    window.location.hash = '';
});

const open = () => render(<RuleBook campaignId="c" sections={sections} />);

describe('BookTable', () => {
    const wide = (scrollLeft: number) => {
        const { container } = render(
            <BookTable
                rows={
                    <tr>
                        <td>North</td>
                    </tr>
                }
            />
        );

        const scroller = container.querySelector('.rb-table') as HTMLElement;

        for (const [key, value] of Object.entries({
            scrollWidth: 500,
            clientWidth: 250,
        }))
            Object.defineProperty(scroller, key, { value });

        scroller.scrollLeft = scrollLeft;
        fireEvent.scroll(scroller);

        return container.querySelector('.rb-table-frame') as HTMLElement;
    };

    it('says nothing when the whole table is seen', () => {
        render(<BookTable rows={null} />);

        expect(screen.queryAllByRole('button')).toHaveLength(0);
    });

    it('tells that there is more to the right until the end', () => {
        const start = wide(0);

        expect(start.dataset.more).toBe('');
        expect(
            within(start)
                .getAllByRole<HTMLButtonElement>('button')
                .map((b) => b.disabled)
        ).toEqual([true, false]);
        cleanup();

        const end = wide(250);

        expect(end.dataset.more).toBeUndefined();
        expect(
            within(end)
                .getAllByRole<HTMLButtonElement>('button')
                .map((b) => b.disabled)
        ).toEqual([false, true]);
    });
});

describe('RuleBook', () => {
    it('puts a table of the lore into a scroller of its own', () => {
        const cell = (text: string): RichNode => ({
            type: 'tableCell',
            content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
        });

        render(
            <RuleBook
                campaignId="c"
                sections={[
                    {
                        id: 'lore',
                        title: 'Lore',
                        kind: 'lore',
                        chapters: [
                            {
                                id: 'a',
                                title: 'Lands',
                                doc: {
                                    type: 'doc',
                                    content: [
                                        {
                                            type: 'table',
                                            content: [
                                                {
                                                    type: 'tableRow',
                                                    content: [cell('North')],
                                                },
                                            ],
                                        },
                                    ],
                                },
                            },
                        ],
                    },
                ]}
            />
        );

        expect(
            document.querySelector('.rb-table tr')?.textContent
        ).toBe('North');
    });

    it('shows one h1, the fields that are filled and no empty labels', () => {
        open();

        expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
        expect(shown()).toBe('System');
        expect(screen.getAllByText('Plain rules').length).toBeGreaterThan(0);
        expect(screen.queryByText(/card\.example/)).toBeNull();
    });

    it('tells the place of a page in its section', () => {
        open();

        expect(
            document.querySelector('.book-page-number')?.textContent
        ).toBe('1 / 1');
    });

    it('goes to the next section after the last page', () => {
        open();
        fireEvent.keyDown(window, { key: 'ArrowRight' });

        expect(shown()).toBe('Mechanics');
    });

    it('opens the section of the hash, an unknown one opens the first', () => {
        window.location.hash = '#book-mechanics';
        open();
        expect(shown()).toBe('Mechanics');
        cleanup();

        window.location.hash = '#book-nothing';
        open();
        expect(shown()).toBe('System');
    });

    it('keeps the chapter in the address and offers the way back to it', () => {
        window.location.hash = '#book-lore/history';
        render(
            <RuleBook
                campaignId="c"
                preview={{ noLore: false }}
                sections={[
                    {
                        id: 'lore',
                        title: 'Lore',
                        kind: 'lore',
                        chapters: ['world', 'history'].map((id) => ({
                            id,
                            title: id,
                            doc: { type: 'doc', content: [] },
                        })),
                    },
                    ...sections,
                ]}
            />
        );

        expect(shown()).toBe('Lore');
        expect(screen.getByRole('link').getAttribute('href')).toBe(
            '/campaigns/c/dm/rules/world?section=lore&chapter=history'
        );

        fireEvent.keyDown(window, { key: 'ArrowRight' });
        expect(window.location.hash).toBe('#book-system');
        expect(screen.getByRole('link').getAttribute('href')).toBe(
            '/campaigns/c/dm/rules/world?section=lore&chapter=history'
        );
    });

    it('keeps the arrows quiet in the search and finds a card', () => {
        open();

        const search = screen.getByRole('searchbox');

        fireEvent.change(search, { target: { value: 'freeze' } });
        fireEvent.keyDown(search, { key: 'ArrowRight' });
        expect(shown()).toBe('System');

        fireEvent.click(screen.getByRole('button', { name: /Panic/ }));
        expect(shown()).toBe('Mechanics');
    });

    it('has a bookmark per section and no contents panel', () => {
        open();

        const nav = screen.getByRole('navigation');

        expect(within(nav).getAllByRole('button')).toHaveLength(2);
        expect(document.querySelector('aside')).toBeNull();
    });

    it('opens a section by its bookmark and marks it', () => {
        open();

        const mark = screen.getByRole('button', { name: 'Mechanics' });

        fireEvent.click(mark);

        expect(shown()).toBe('Mechanics');
        expect(mark.getAttribute('aria-current')).toBe('true');
        expect(
            screen
                .getByRole('button', { name: 'System' })
                .getAttribute('aria-current')
        ).toBeNull();
    });

    it('lists the rules of a section, a row opens the rule', () => {
        const onOpen = vi.fn();

        render(
            <BookBlockView
                block={{
                    kind: 'contents',
                    columns: 2,
                    entries: [
                        { block: 2, title: 'Panic' },
                        { block: 3, title: 'Rage' },
                    ],
                }}
                from={0}
                to={1}
                section={{ id: 'mechanics', number: 1 }}
                campaignId="c"
                onOpen={onOpen}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'Rage' }));

        expect(onOpen).toHaveBeenCalledWith(3);
    });
});
