// @vitest-environment happy-dom
import {
    act,
    cleanup,
    fireEvent,
    render,
    renderHook,
    screen,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SlideFilmstrip } from '../SlideFilmstrip';

import { useSlideFileDrop } from '@/lib/hooks/show';

vi.mock('@/components/common/entity/images/OptimizedImage', () => ({
    OptimizedImage: ({
        alt,
        className,
    }: {
        alt: string;
        className?: string;
    }) => <img alt={alt} className={className} />,
}));

afterEach(cleanup);

const slides = [
    { id: 'a', imageUrl: 'https://x.supabase.co/a.webp', title: 'Tavern' },
    { id: 'b', imageUrl: 'https://x.supabase.co/b.webp', trackId: 't1' },
];

const setup = (
    selectedId: string | null = 'a',
    orientation?: 'vertical' | 'horizontal'
) => {
    const actions = {
        select: vi.fn(),
        open: vi.fn(),
        dispatch: vi.fn(),
        remove: vi.fn(),
    };

    render(
        <SlideFilmstrip
            slides={slides}
            selectedId={selectedId}
            actions={actions}
            add={<span>add-slot</span>}
            orientation={orientation}
        />
    );

    return actions;
};

const openMenu = (i: number) =>
    fireEvent.pointerDown(
        screen.getAllByRole('button', {
            name: 'showEditor.workspace.thumbMenu',
        })[i],
        { button: 0, ctrlKey: false }
    );

describe('SlideFilmstrip', () => {
    it('alt+arrow on the kebab moves the slide and does not open the menu', () => {
        const actions = setup('a', 'vertical');

        fireEvent.keyDown(
            screen.getAllByRole('button', {
                name: 'showEditor.workspace.thumbMenu',
            })[0],
            { key: 'ArrowDown', altKey: true }
        );

        expect(actions.dispatch).toHaveBeenCalledWith({
            type: 'move',
            id: 'a',
            dir: 1,
        });
        expect(screen.queryByRole('menu')).toBeNull();
    });

    it('alt+arrow on a focused unselected thumb moves that slide, not the selected one', () => {
        const actions = setup('a', 'vertical');

        const items = screen.getAllByRole('listitem');

        const main = items[1].querySelector('button')!;

        fireEvent.keyDown(main, { key: 'ArrowUp', altKey: true });

        expect(actions.dispatch).toHaveBeenCalledTimes(1);
        expect(actions.dispatch).toHaveBeenCalledWith({
            type: 'move',
            id: 'b',
            dir: -1,
        });
    });

    it('overlays the number and track badge; the title is only a tooltip', () => {
        setup();

        const [first] = screen.getAllByRole('button', { name: /show\.slide / });

        expect(screen.queryByText('Tavern')).toBeNull();
        expect(first.getAttribute('title')).toBe('Tavern');
        expect(first.textContent).toContain('1');
        expect(screen.getAllByLabelText('show.grid.hasTrack')).toHaveLength(1);
    });

    it('marks only the selected thumb, with the lit frame', () => {
        setup('b');

        const [first, second] = screen.getAllByRole('button', {
            name: /show\.slide /,
        });

        expect(first.getAttribute('aria-current')).toBeNull();
        expect(first.className).not.toContain('hud-frame-lit');
        expect(second.getAttribute('aria-current')).toBe('true');
        expect(second.className).toContain('hud-frame-lit');
    });

    it('clicking a thumb opens it', () => {
        const { open, select } = setup();

        fireEvent.click(
            screen.getByRole('button', { name: 'show.slide {"index":2}' })
        );

        expect(open).toHaveBeenCalledWith('b');
        expect(select).not.toHaveBeenCalled();
    });

    it('menu: move right dispatches move, delete calls remove', () => {
        const { dispatch, remove } = setup();

        openMenu(0);
        fireEvent.click(
            screen.getByRole('menuitem', { name: 'show.grid.moveRight' })
        );

        expect(dispatch).toHaveBeenCalledWith({
            type: 'move',
            id: 'a',
            dir: 1,
        });

        openMenu(1);
        fireEvent.click(
            screen.getByRole('menuitem', { name: 'show.grid.remove' })
        );

        expect(remove).toHaveBeenCalledWith('b');
    });
});

describe('SlideFilmstrip add slot', () => {
    it('vertical: sits in the scroller above the list, first in tab order', () => {
        setup('a', 'vertical');

        const list = screen.getByRole('list', {
            name: 'showEditor.workspace.filmstrip',
        });

        const slot = screen
            .getByText('add-slot')
            .closest('[data-tour="show.add"]') as HTMLElement;

        expect(list.contains(slot)).toBe(false);
        expect(slot.parentElement).toBe(list.parentElement);
        expect(slot.nextElementSibling).toBe(list);
        expect(slot.className).toContain('sticky');
        expect(slot.className).not.toContain('mt-auto');
    });

    it('horizontal: closes the strip after the last thumb', () => {
        setup('a', 'horizontal');

        const list = screen.getByRole('list', {
            name: 'showEditor.workspace.filmstrip',
        });

        const slot = screen
            .getByText('add-slot')
            .closest('[data-tour="show.add"]') as HTMLElement;

        expect(slot.parentElement).toBe(list.parentElement);
        expect(
            list.compareDocumentPosition(slot) & Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();
    });
});

describe('SlideFilmstrip scrolling', () => {
    const original = Element.prototype.scrollIntoView;

    afterEach(() => {
        Element.prototype.scrollIntoView = original;
    });

    it('selecting a new slide scrolls it into view', () => {
        const scroll = vi.fn();

        Element.prototype.scrollIntoView = scroll;

        const props = {
            actions: {
                select: vi.fn(),
                open: vi.fn(),
                dispatch: vi.fn(),
                remove: vi.fn(),
            },
            add: <span>add-slot</span>,
        };

        const { rerender } = render(
            <SlideFilmstrip slides={slides} selectedId="a" {...props} />
        );

        scroll.mockClear();

        const extra = { id: 'c', imageUrl: 'https://x.supabase.co/c.webp' };

        rerender(
            <SlideFilmstrip
                slides={[...slides, extra]}
                selectedId="c"
                {...props}
            />
        );

        expect(scroll).toHaveBeenCalled();
        expect(
            (scroll.mock.contexts.at(-1) as HTMLElement).contains(
                screen.getByRole('button', { name: 'show.slide {"index":3}' })
            )
        ).toBe(true);
    });
});

describe('SlideFilmstrip vertical', () => {
    it('menu offers move up/down', () => {
        const { dispatch } = setup('a', 'vertical');

        openMenu(1);
        fireEvent.click(
            screen.getByRole('menuitem', { name: 'show.grid.moveUp' })
        );

        expect(dispatch).toHaveBeenCalledWith({
            type: 'move',
            id: 'b',
            dir: -1,
        });
    });
});

describe('SlideFilmstrip sorting', () => {
    it('thumbs are sortable and a click still selects', () => {
        const { open } = setup();

        const [first] = screen.getAllByRole('button', { name: /show\.slide / });

        expect(first.getAttribute('aria-roledescription')).toBe('sortable');

        fireEvent.click(first);

        expect(open).toHaveBeenCalledWith('a');
    });

    it('Enter on a thumb is not swallowed by the keyboard sensor, Space is', () => {
        setup();

        const [first] = screen.getAllByRole('button', { name: /show\.slide / });

        expect(fireEvent.keyDown(first, { key: 'Enter', code: 'Enter' })).toBe(
            true
        );
        expect(fireEvent.keyDown(first, { key: ' ', code: 'Space' })).toBe(
            false
        );
    });

    it('an in-page drag does not highlight the file drop zone', () => {
        const { result } = renderHook(() =>
            useSlideFileDrop({ count: 2, addFiles: vi.fn(), notify: vi.fn() })
        );

        act(() =>
            result.current.handlers.onDragEnter({
                dataTransfer: { types: ['text/plain'] },
            } as never)
        );

        expect(result.current.over).toBe(false);
    });

    it('marks a hidden slide', () => {
        render(
            <SlideFilmstrip
                slides={[{ ...slides[0], hidden: true }, slides[1]]}
                selectedId="a"
                actions={{
                    select: vi.fn(),
                    open: vi.fn(),
                    dispatch: vi.fn(),
                    remove: vi.fn(),
                }}
                add={null}
            />
        );

        expect(screen.getAllByLabelText('show.hiddenMark')).toHaveLength(1);
    });

    it('renders a cover slide with an object-cover image', () => {
        render(
            <SlideFilmstrip
                slides={[{ ...slides[0], fit: 'cover' }, slides[1]]}
                selectedId="a"
                actions={{
                    select: vi.fn(),
                    open: vi.fn(),
                    dispatch: vi.fn(),
                    remove: vi.fn(),
                }}
                add={null}
            />
        );

        const imgs = document.querySelectorAll('img');

        expect(imgs[0].className).toContain('object-cover');
        expect(imgs[1].className).toContain('object-contain');
    });
});
