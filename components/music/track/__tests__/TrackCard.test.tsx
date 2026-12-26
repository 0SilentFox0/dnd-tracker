// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { TrackItemProps } from '../track-item';
import { TrackCard } from '../TrackCard';

import type { CampaignTrack } from '@/types/media/audio';

vi.mock('@/lib/hooks/music/useTrackDuration', () => ({
    useTrackDuration: () => 61,
}));

vi.mock('@/components/ui/dropdown-menu', () => {
    const Pass = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>;

    return {
        DropdownMenu: Pass,
        DropdownMenuTrigger: Pass,
        DropdownMenuContent: Pass,
        DropdownMenuSub: Pass,
        DropdownMenuSubTrigger: Pass,
        DropdownMenuSubContent: Pass,
        DropdownMenuSeparator: () => null,
        DropdownMenuItem: ({
            children,
            onClick,
            disabled,
        }: {
            children?: React.ReactNode;
            onClick?: () => void;
            disabled?: boolean;
        }) => (
            <button type="button" disabled={disabled} onClick={onClick}>
                {children}
            </button>
        ),
    };
});

afterEach(cleanup);

const base: CampaignTrack = {
    id: 't',
    title: 'Storm',
    kind: 'youtube',
    url: null,
    youtubeId: 'dQw4w9WgXcQ',
    durationSec: 61,
    sortOrder: 0,
    createdAt: '',
    category: null,
    isFavorite: false,
};

function setup(over: { track?: Partial<CampaignTrack>; playing?: boolean; progress?: number | null } = {}) {
    const actions = {
        onToggle: vi.fn(),
        onRename: vi.fn(),
        onEdit: vi.fn(),
        onDelete: vi.fn(),
        onFavorite: vi.fn(),
        onMove: vi.fn(),
        onAddToPlaylist: vi.fn(),
    };

    const props: TrackItemProps = {
        track: { ...base, ...over.track },
        playlists: [{ id: 'p', name: 'Mood', sortOrder: 0, trackIds: [] }],
        state: {
            playing: over.playing ?? false,
            failed: false,
            progress: over.progress ?? null,
            canEarlier: true,
            canLater: false,
            index: 0,
            tourSource: true,
        },
        actions,
    };

    render(
        <ol>
            <TrackCard {...props} />
        </ol>
    );

    return actions;
}

describe('TrackCard', () => {
    it('toggles play and reflects the playing state', () => {
        const actions = setup();

        fireEvent.click(screen.getByRole('button', { name: 'music.list.play' }));
        expect(actions.onToggle).toHaveBeenCalledOnce();
        cleanup();

        setup({ playing: true, progress: 0.5 });
        expect(
            screen.getByRole('button', { name: 'music.list.pause' })
        ).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');
    });

    it('toggles the favorite heart', () => {
        const actions = setup();

        fireEvent.click(screen.getByRole('button', { name: 'music.card.favoriteAdd' }));
        expect(actions.onFavorite).toHaveBeenCalledWith(true);
        cleanup();

        const again = setup({ track: { isFavorite: true } });

        fireEvent.click(screen.getByRole('button', { name: 'music.card.favoriteRemove' }));
        expect(again.onFavorite).toHaveBeenCalledWith(false);
    });

    it('opens edit and offers move, playlist and delete in the menu', () => {
        const actions = setup();

        fireEvent.click(screen.getByRole('button', { name: 'common.actions.edit' }));
        expect(actions.onEdit).toHaveBeenCalledOnce();

        fireEvent.click(screen.getByText('music.list.earlier'));
        expect(actions.onMove).toHaveBeenCalledWith(-1);
        expect(screen.getByText('music.list.later').closest('button')).toBeDisabled();

        fireEvent.click(screen.getByText('Mood'));
        expect(actions.onAddToPlaylist).toHaveBeenCalledWith('p');

        fireEvent.click(screen.getByText('common.actions.delete'));
        expect(actions.onDelete).toHaveBeenCalledOnce();
    });

    it('uses the lit frame only while playing', () => {
        setup();
        expect(document.querySelector('.hud-frame-card')).not.toBeNull();
        expect(document.querySelector('.hud-frame-card-lit')).toBeNull();
        cleanup();

        setup({ playing: true, progress: 0.2 });
        expect(document.querySelector('.hud-frame-card-lit')).not.toBeNull();
    });

    it('shows the title without the category prefix and keeps it on rename', () => {
        const actions = setup({ track: { title: 'People - City' } });

        const input = screen.getByRole('textbox', { name: 'music.list.titleName' });

        expect(input).toHaveValue('City');

        fireEvent.change(input, { target: { value: 'Town' } });
        fireEvent.blur(input);
        expect(actions.onRename).toHaveBeenCalledWith('People - Town');
    });
});
