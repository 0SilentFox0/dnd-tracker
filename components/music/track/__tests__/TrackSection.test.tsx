// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TrackSection } from '../TrackSection';

import type { CampaignTrack } from '@/types/media/audio';

afterEach(cleanup);

const track = (id: string): CampaignTrack => ({
    id,
    title: id,
    kind: 'youtube',
    url: null,
    youtubeId: 'dQw4w9WgXcQ',
    durationSec: 1,
    sortOrder: 0,
    createdAt: '',
    category: 'Fight',
    isFavorite: false,
});

describe('TrackSection', () => {
    it('renders the header with the count and "All" selects the category', () => {
        const onShowAll = vi.fn();

        render(
            <TrackSection
                name="Fight"
                label="Fight"
                tracks={[track('a'), track('b')]}
                onShowAll={onShowAll}
                renderTrack={(t) => <li key={t.id}>{t.id}</li>}
            />
        );

        expect(screen.getByRole('heading', { name: 'Fight' })).toBeInTheDocument();
        expect(screen.getByText(/music.section.count/)).toBeInTheDocument();

        fireEvent.click(
            screen.getByRole('button', { name: /music.section.showAllLabel/ })
        );
        expect(onShowAll).toHaveBeenCalledOnce();
    });
});
