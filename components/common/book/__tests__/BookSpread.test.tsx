// @vitest-environment happy-dom
import { useState } from 'react';
import {
    act,
    cleanup,
    fireEvent,
    render,
    renderHook,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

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

afterEach(cleanup);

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

describe('BookSpread turning', () => {
    const labels = { back: 'Previous page', forward: 'Next page' };

    const setup = (turning: { back?: () => void; forward?: () => void }) => {
        const view = render(
            <BookSpread
                bookRef={{ current: null }}
                left={<a href="#x">link</a>}
                turning={{ ...turning, labels }}
            />
        );

        const swipe = (dx: number, dy = 0, pointerType = 'touch') => {
            const link = view.getByText('link');

            const at = { isPrimary: true, pointerType };

            fireEvent.pointerDown(link, { ...at, clientX: 200, clientY: 200 });
            fireEvent.pointerUp(link, {
                ...at,
                clientX: 200 + dx,
                clientY: 200 + dy,
            });
        };

        return { view, swipe };
    };

    it('shows an edge only for a direction with a handler', () => {
        const forward = vi.fn();

        const { view } = setup({ forward });

        expect(view.queryByLabelText(labels.back)).toBeNull();
        fireEvent.click(view.getByLabelText(labels.forward));
        expect(forward).toHaveBeenCalledTimes(1);
        expect(view.container.querySelector('.book-spread button')).toBeNull();
    });

    it('turns on a horizontal swipe by touch or pen', () => {
        const back = vi.fn();

        const forward = vi.fn();

        const { swipe } = setup({ back, forward });

        swipe(-80);
        swipe(80, 20, 'pen');

        expect(forward).toHaveBeenCalledTimes(1);
        expect(back).toHaveBeenCalledTimes(1);
    });

    it('ignores a mouse drag, a short move and a mostly vertical one', () => {
        const forward = vi.fn();

        const { swipe } = setup({ forward });

        swipe(-80, 0, 'mouse');
        swipe(-40);
        swipe(-80, 60);

        expect(forward).not.toHaveBeenCalled();
    });

    it('swallows the click that ends a swipe, not the next one', () => {
        const { view, swipe } = setup({ forward: vi.fn() });

        swipe(-80);

        const link = view.getByText('link');

        expect(fireEvent.click(link, { detail: 1 })).toBe(false);
        expect(fireEvent.click(link, { detail: 1 })).toBe(true);
    });
});
