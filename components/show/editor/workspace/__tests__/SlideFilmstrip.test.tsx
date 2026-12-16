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

vi.mock('@/components/common/entity/OptimizedImage', () => ({
    OptimizedImage: ({ alt }: { alt: string }) => <img alt={alt} />,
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
        screen.getAllByRole('button', { name: 'show.workspace.thumbMenu' })[i],
        { button: 0, ctrlKey: false }
    );

describe('SlideFilmstrip', () => {
    it('alt+arrow on the kebab moves the slide and does not open the menu', () => {
        const actions = setup('a', 'vertical');

        fireEvent.keyDown(
            screen.getAllByRole('button', { name: 'show.workspace.thumbMenu' })[0],
            { key: 'ArrowDown', altKey: true }
        );

        expect(actions.dispatch).toHaveBeenCalledWith({
            type: 'move',
            id: 'a',
            dir: 1,
        });
        expect(screen.queryByRole('menu')).toBeNull();
    });

    it('renders number, title, track badge and the add slot after the thumbs', () => {
        setup();

        const items = screen.getAllByRole('listitem');

        expect(items[items.length - 1].textContent).toBe('add-slot');
        expect(screen.getByText('Tavern')).toBeTruthy();
        expect(screen.getAllByLabelText('show.grid.hasTrack')).toHaveLength(1);
    });

    it('marks only the selected thumb', () => {
        setup('b');

        const [first, second] = screen.getAllByRole('button', {
            name: /show\.slide /,
        });

        expect(first.getAttribute('aria-current')).toBeNull();
        expect(second.getAttribute('aria-current')).toBe('true');
    });

    it('clicking a thumb opens it', () => {
        const { open, select } = setup();

        fireEvent.click(screen.getByRole('button', { name: 'show.slide {"index":2}' }));

        expect(open).toHaveBeenCalledWith('b');
        expect(select).not.toHaveBeenCalled();
    });

    it('menu: move right dispatches move, delete calls remove', () => {
        const { dispatch, remove } = setup();

        openMenu(0);
        fireEvent.click(screen.getByRole('menuitem', { name: 'show.grid.moveRight' }));

        expect(dispatch).toHaveBeenCalledWith({ type: 'move', id: 'a', dir: 1 });

        openMenu(1);
        fireEvent.click(screen.getByRole('menuitem', { name: 'show.grid.remove' }));

        expect(remove).toHaveBeenCalledWith('b');
    });
});

describe('SlideFilmstrip vertical', () => {
    it('menu offers move up/down', () => {
        const { dispatch } = setup('a', 'vertical');

        openMenu(1);
        fireEvent.click(screen.getByRole('menuitem', { name: 'show.grid.moveUp' }));

        expect(dispatch).toHaveBeenCalledWith({ type: 'move', id: 'b', dir: -1 });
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

        expect(fireEvent.keyDown(first, { key: 'Enter', code: 'Enter' })).toBe(true);
        expect(fireEvent.keyDown(first, { key: ' ', code: 'Space' })).toBe(false);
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
});
