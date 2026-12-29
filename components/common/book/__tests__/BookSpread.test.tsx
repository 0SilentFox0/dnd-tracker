// @vitest-environment happy-dom
import { useState } from 'react';
import { act, render, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { BookSpread } from '@/components/common/book/BookSpread';
import { usePageTurn } from '@/lib/hooks/common/usePageTurn';

const overlayOf = () =>
    document.querySelector<HTMLElement>('[data-book-overlay]')!;

function Book({ single }: { single?: boolean }) {
    const { bookRef, turn } = usePageTurn();

    const [page, setPage] = useState(1);

    return (
        <>
            <button onClick={() => turn('forward', () => setPage(page + 2))}>
                next
            </button>
            <BookSpread
                bookRef={bookRef}
                left={`text ${page}`}
                right={single ? undefined : `text ${page + 1}`}
                numbers={{ left: page }}
            />
        </>
    );
}

describe('BookSpread', () => {
    it('renders two pages, or one without `right`', () => {
        const two = render(<Book />);

        expect(document.querySelectorAll('[data-book-page]')).toHaveLength(2);
        two.unmount();

        render(<Book single />);
        expect(document.querySelectorAll('[data-book-page]')).toHaveLength(1);
        expect(overlayOf().childElementCount).toBe(0);
    });

    it('turns: the new spread is in place at once, the overlay holds the old one', () => {
        const view = render(<Book />);

        act(() => view.getByRole('button').click());

        const live = document.querySelector('.book-spread > [data-book-page]')!;

        expect(live.textContent).toContain('text 3');
        expect(overlayOf().querySelector('.book-resting')!.textContent).toBe(
            'text 11'
        );
    });

    it('commits without an overlay under reduced motion', () => {
        const matchMedia = window.matchMedia;

        window.matchMedia = (query: string) =>
            ({
                matches: query.includes('reduced-motion'),
                media: query,
                addEventListener: () => {},
                removeEventListener: () => {},
            }) as unknown as MediaQueryList;

        const commit = vi.fn();

        const { result } = renderHook(() => usePageTurn());

        const root = document.createElement('div');

        root.innerHTML =
            '<section data-book-page="a"></section><div data-book-overlay></div>';
        result.current.bookRef.current = root;
        act(() => result.current.turn('forward', commit));

        expect(commit).toHaveBeenCalledTimes(1);
        expect(root.querySelector('.book-strip')).toBeNull();
        window.matchMedia = matchMedia;
    });
});
