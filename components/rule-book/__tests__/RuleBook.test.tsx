// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { RuleBook } from '@/components/rule-book/RuleBook';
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

describe('RuleBook', () => {
    it('shows one h1, the fields that are filled and no empty labels', () => {
        open();

        expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
        expect(shown()).toBe('System');
        expect(screen.getAllByText('Plain rules').length).toBeGreaterThan(0);
        expect(screen.queryByText(/card\.example/)).toBeNull();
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

    it('keeps the arrows quiet in the search and finds a card', () => {
        open();

        const search = screen.getByRole('searchbox');

        fireEvent.change(search, { target: { value: 'freeze' } });
        fireEvent.keyDown(search, { key: 'ArrowRight' });
        expect(shown()).toBe('System');

        fireEvent.click(screen.getByRole('button', { name: /Panic/ }));
        expect(shown()).toBe('Mechanics');
    });
});
