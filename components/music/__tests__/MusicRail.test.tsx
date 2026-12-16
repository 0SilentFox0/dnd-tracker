// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MusicRail } from '../MusicRail';

afterEach(cleanup);

const model = {
    total: 3,
    categories: [
        { name: 'Fight', count: 2 },
        { name: '__other', count: 1 },
    ],
    favoritesCount: 1,
    playlists: [{ id: 'p', name: 'Mood', sortOrder: 0, trackIds: ['a'] }],
};

function setup(selected: Parameters<typeof MusicRail>[0]['selected'] = { kind: 'all' }) {
    const actions = { onSelect: vi.fn(), onCreatePlaylist: vi.fn(), onDropTrack: vi.fn() };

    render(<MusicRail model={model} selected={selected} actions={actions} />);

    return actions;
}

describe('MusicRail', () => {
    it('shows the all total, category and favorites counts', () => {
        setup();

        expect(screen.getByRole('treeitem', { name: /music.page.railAll/ }).textContent).toContain('3');
        expect(screen.getByRole('treeitem', { name: /Fight/ }).textContent).toContain('2');
        expect(screen.getByRole('treeitem', { name: /music.rail.favorites/ }).textContent).toContain('1');
    });

    it('selects a category, favorites and all', () => {
        const actions = setup({ kind: 'favorites' });

        fireEvent.click(screen.getByRole('treeitem', { name: /Fight/ }));
        expect(actions.onSelect).toHaveBeenCalledWith({ kind: 'category', name: 'Fight' });

        fireEvent.click(screen.getByRole('treeitem', { name: /music.page.railAll/ }));
        expect(actions.onSelect).toHaveBeenCalledWith({ kind: 'all' });
        expect(screen.getByRole('treeitem', { name: /music.rail.favorites/ })).toHaveAttribute(
            'aria-selected',
            'true'
        );
    });

    it('creates a playlist and takes a dropped track', () => {
        const actions = setup();

        fireEvent.click(screen.getByRole('button', { name: /music.rail.newPlaylist/ }));
        expect(actions.onCreatePlaylist).toHaveBeenCalledOnce();

        fireEvent.drop(screen.getByRole('treeitem', { name: /Fight/ }), {
            dataTransfer: {
                types: ['application/x-critnest-track'],
                getData: () => 't1',
            },
        });
        expect(actions.onDropTrack).toHaveBeenCalledWith(
            { kind: 'category', name: 'Fight' },
            't1'
        );
    });

    it('ignores drops on the favorites row', () => {
        const actions = setup();

        fireEvent.drop(screen.getByRole('treeitem', { name: /music.rail.favorites/ }), {
            dataTransfer: {
                types: ['application/x-critnest-track'],
                getData: () => 't1',
            },
        });
        expect(actions.onDropTrack).not.toHaveBeenCalled();
    });
});
