// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SlideFilmstrip } from '../SlideFilmstrip';

vi.mock('@/components/common/entity/OptimizedImage', () => ({
    OptimizedImage: ({ alt }: { alt: string }) => <img alt={alt} />,
}));

afterEach(cleanup);

const slides = [
    { id: 'a', imageUrl: 'https://x.supabase.co/a.webp', title: 'Tavern' },
    { id: 'b', imageUrl: 'https://x.supabase.co/b.webp', trackId: 't1' },
];

const setup = (selectedId: string | null = 'a') => {
    const actions = { select: vi.fn(), dispatch: vi.fn(), remove: vi.fn() };

    render(
        <SlideFilmstrip
            slides={slides}
            selectedId={selectedId}
            actions={actions}
            add={<span>add-slot</span>}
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
    it('renders number, title, track badge and the add slot', () => {
        setup();

        expect(screen.getByText('add-slot')).toBeTruthy();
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

    it('clicking a thumb selects it', () => {
        const { select } = setup();

        fireEvent.click(screen.getByRole('button', { name: 'show.slide {"index":2}' }));

        expect(select).toHaveBeenCalledWith('b');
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
