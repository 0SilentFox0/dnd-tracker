/**
 * @vitest-environment happy-dom
 */
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CampaignTrack } from '@/types/media/audio';

const h = vi.hoisted(() => ({ tracks: [] as unknown[] }));

vi.mock('@/lib/hooks/music/useMusicLibrary', () => ({
    useMusicLibrary: () => ({
        tracks: h.tracks,
        isLoading: false,
        isBusy: false,
        upload: vi.fn(),
        addYoutube: vi.fn(),
        rename: vi.fn(),
        update: vi.fn(),
        remove: vi.fn(),
        move: vi.fn(),
        saveDuration: vi.fn(),
    }),
}));
vi.mock('@/lib/hooks/music/useMusicCollections', () => ({
    useMusicCollections: () => ({
        playlists: [],
        toggleFavorite: vi.fn(),
        actions: {},
    }),
}));
vi.mock('@/lib/hooks/music/useTrackPreview', () => ({
    useTrackPreview: () => ({
        playingId: null,
        failedId: null,
        progress: null,
        toggle: vi.fn(),
        stop: vi.fn(),
    }),
}));
vi.mock('@/components/music/TrackDuration', () => ({
    TrackDuration: () => <span>0:01</span>,
}));
vi.mock('@/components/content-copy/ContentCopyButton', () => ({
    ContentCopyButton: () => null,
}));

import { DMMusicPageClient } from './../page-client';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

enableRealIntl();

const track = (id: string, title: string, category: string): CampaignTrack => ({
    id,
    title,
    kind: 'youtube',
    url: null,
    youtubeId: 'dQw4w9WgXcQ',
    durationSec: 60,
    sortOrder: 0,
    createdAt: '',
    category,
    isFavorite: false,
});

const renderPage = () =>
    renderWithIntl(
        <DMMusicPageClient campaignId="c" initialTracks={[]} maxTracks={50} />,
        { locale: 'en', namespaces: ['common', 'validation', 'music'] }
    );

describe('DMMusicPageClient', () => {
    beforeEach(() => {
        h.tracks = [
            ...Array.from({ length: 10 }, (_, i) => track(`f${i}`, `Fight ${i}`, 'Fight')),
            track('r1', 'Calm lake', 'Rest'),
        ];
    });
    afterEach(cleanup);

    it('renders a section per category with the first 8 tracks and a banner', async () => {
        await renderPage();

        expect(screen.getByRole('group', { name: '' }).textContent).toContain('Favorites');

        const fight = screen.getByRole('region', { name: 'Fight' });

        expect(within(fight).getAllByRole('textbox')).toHaveLength(8);
        expect(screen.getByRole('region', { name: 'Rest' })).toBeInTheDocument();
    });

    it('"All" on a section selects its category with the full list', async () => {
        await renderPage();
        fireEvent.click(screen.getByRole('button', { name: 'All tracks in “Fight”' }));

        expect(screen.queryByRole('region', { name: 'Rest' })).toBeNull();
        expect(screen.getAllByRole('textbox', { name: 'Track title' }).length).toBe(10);
        expect(screen.getByRole('heading', { name: 'Fight' })).toBeInTheDocument();
        expect(screen.getByText('(10 tracks)')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'All tracks in “Fight”' })).toBeNull();
    });
});
