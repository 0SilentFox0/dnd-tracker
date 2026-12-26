// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { TrackItemProps } from '../track/track-item';

import type { TrackScope } from '@/lib/utils/audio/track-view';
import type { CampaignTrack } from '@/types/media/audio';

const cards = vi.hoisted(() => ({ props: [] as unknown[] }));

vi.mock('next-intl', async (orig) => {
    const { makeT } = await import('@/lib/i18n/test/mock-t');

    return {
        ...(await orig<object>()),
        useTranslations: (namespace?: string) => makeT(namespace),
    };
});
vi.mock('../track/TrackCard', () => ({
    TrackCard: (props: unknown) => {
        cards.props.push(props);

        return null;
    },
}));

import { MusicTracks } from '../MusicTracks';

type Page = Parameters<typeof MusicTracks>[0]['page'];

const track = (id: string, category: string, youtubeId: string | null = null) =>
    ({ id, title: id, category, youtubeId, url: null, kind: 'youtube' }) as CampaignTrack;

const fight = Array.from({ length: 9 }, (_, i) => track(`f${i}`, 'Fight'));

const rest = [track('r0', 'Rest', 'abc')];

const boss = { id: 'p1', name: 'Boss', trackIds: ['f0'] };

const fns = {
    addTrack: vi.fn(),
    removeTrack: vi.fn(),
    remove: vi.fn(),
    setScope: vi.fn(),
    reset: vi.fn(),
    onEdit: vi.fn(),
    onRenamePlaylist: vi.fn(),
};

const show = (scope: TrackScope, visible: CampaignTrack[], filtered = false) =>
    render(
        <MusicTracks
            page={
                {
                    library: { rename: vi.fn(), remove: vi.fn(), saveDuration: vi.fn() },
                    collections: {
                        playlists: [boss],
                        toggleFavorite: vi.fn(),
                        actions: fns,
                    },
                    preview: { playingId: 'f1', failedId: null, progress: 0.5, toggle: vi.fn() },
                    view: {
                        scope: { value: scope, set: fns.setScope },
                        filter: { active: filtered, data: { query: 'zz' }, reset: fns.reset },
                        visible,
                        groups: [
                            { name: 'Fight', tracks: fight },
                            { name: 'Rest', tracks: rest },
                        ],
                    },
                    canMove: () => true,
                    move: vi.fn(),
                } as unknown as Page
            }
            onEdit={fns.onEdit}
            onRenamePlaylist={fns.onRenamePlaylist}
        />
    );

const shown = () => cards.props as TrackItemProps[];

beforeEach(() => {
    cards.props = [];
    vi.clearAllMocks();
});
afterEach(cleanup);

describe('MusicTracks', () => {
    it('numbers the cards of all sections in one row and marks the first with a source', () => {
        show({ kind: 'all' }, [...fight, ...rest]);

        expect(shown().map((c) => [c.track.id, c.state.index])).toEqual([
            ...fight.slice(0, 8).map((t, i) => [t.id, i]),
            ['r0', 8],
        ]);
        expect(shown().filter((c) => c.state.tourSource).map((c) => c.track.id)).toEqual(['r0']);
    });

    it('only the playing track has progress', () => {
        show({ kind: 'favorites' }, fight.slice(0, 3));

        expect(shown().map((c) => [c.state.playing, c.state.progress])).toEqual([
            [false, null],
            [true, 0.5],
            [false, null],
        ]);
    });

    it('a filter replaces the sections with one list', () => {
        show({ kind: 'all' }, rest, true);

        expect(screen.queryByRole('region')).toBeNull();
        expect(shown()).toHaveLength(1);
    });

    it('a playlist can be renamed, deleted and lose a track', () => {
        show({ kind: 'playlist', id: 'p1' }, [fight[0]]);

        shown()[0].actions.onRemoveFromPlaylist?.();
        fireEvent.click(screen.getByRole('button', { name: 'music.playlists.rename' }));
        fireEvent.click(screen.getByRole('button', { name: 'music.playlists.delete' }));

        expect(fns.removeTrack).toHaveBeenCalledWith('p1', 'f0');
        expect(fns.onRenamePlaylist).toHaveBeenCalledWith(boss);
        expect(fns.remove).toHaveBeenCalledWith(boss);
    });

    it('outside a playlist there is nothing to remove from', () => {
        show({ kind: 'favorites' }, [fight[0]]);

        expect(shown()[0].actions).not.toHaveProperty('onRemoveFromPlaylist');
    });

    it.each<[string, TrackScope, string]>([
        ['playlist', { kind: 'playlist', id: 'p1' }, 'music.page.emptyPlaylist'],
        ['favorites', { kind: 'favorites' }, 'music.page.emptyFavorites'],
    ])('says why the %s is empty', (_name, scope, text) => {
        show(scope, []);

        expect(screen.getByText(text)).toBeInTheDocument();
    });

    it('an empty search offers to clear it', () => {
        show({ kind: 'all' }, [], true);
        fireEvent.click(screen.getByRole('button'));

        expect(fns.reset).toHaveBeenCalledOnce();
    });
});
