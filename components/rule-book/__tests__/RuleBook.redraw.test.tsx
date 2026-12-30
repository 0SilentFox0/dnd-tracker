// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RuleBook } from '@/components/rule-book/RuleBook';
import type { BookSectionView } from '@/types/rule-book';

const drawn = vi.hoisted(() => vi.fn());

vi.mock('@/components/rule-book/BookBlockView', () => ({
    BookBlockView: () => {
        drawn();

        return null;
    },
}));

const sections: BookSectionView[] = [
    {
        id: 'system',
        title: 'System',
        kind: 'cards',
        cards: [{ title: 'Panic', gist: 'You freeze' }],
    },
];

afterEach(cleanup);

describe('RuleBook search', () => {
    it('a typed letter redraws neither the pages nor the measuring copies', () => {
        render(<RuleBook campaignId="c" sections={sections} />);
        drawn.mockClear();

        fireEvent.change(screen.getByRole('searchbox'), {
            target: { value: 'freeze' },
        });

        expect(screen.getByRole('button', { name: /Panic/ })).toBeTruthy();
        expect(drawn).not.toHaveBeenCalled();
    });
});
