// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LocationBattleTrackBlock } from '../LocationBattleTrackBlock';

import { BattleStatus } from '@/lib/constants/battle';
import { LOCATION_LINKS_MAX } from '@/lib/constants/campaign/world';
import { useLocationLinks } from '@/lib/hooks/world';

vi.mock('@/lib/hooks/world', () => ({ useLocationLinks: vi.fn() }));
vi.mock('@/components/scenario/editor/dialogs/BattlePickerDialog', () => ({
    BattlePickerDialog: ({
        open,
        onPick,
    }: {
        open: boolean;
        onPick: (id: string) => void;
    }) =>
        open ? <button onClick={() => onPick('b2')}>pick-battle</button> : null,
}));
vi.mock('@/components/scenario/editor/dialogs/SectionTrackDialog', () => ({
    SectionTrackDialog: ({
        open,
        onPick,
    }: {
        open: boolean;
        onPick: (id: string) => void;
    }) =>
        open ? <button onClick={() => onPick('t2')}>pick-track</button> : null,
}));

const L = (key: string) => `worldLocation.links.${key}`;

const launchBattle = vi.fn();

const playTrack = vi.fn();

const retry = vi.fn();

const hook = (over: Record<string, unknown> = {}) =>
    vi.mocked(useLocationLinks).mockReturnValue({
        battles: [
            {
                id: 'b1',
                item: { name: 'Ambush', status: BattleStatus.PREPARED },
            },
        ],
        tracks: [{ id: 't1', item: { title: 'Theme' } }],
        loading: false,
        error: null,
        retry,
        pending: false,
        actions: { launchBattle, playTrack },
        ...over,
    } as unknown as ReturnType<typeof useLocationLinks>);

const setup = (
    links = { battleIds: ['b1'], trackIds: ['t1'] },
    onChange = vi.fn()
) => {
    render(
        <LocationBattleTrackBlock
            campaignId="c"
            links={links}
            onChange={onChange}
        />
    );

    return onChange;
};

describe('LocationBattleTrackBlock', () => {
    beforeEach(() => hook());

    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('launches a pending battle and plays a track', () => {
        setup();

        fireEvent.click(screen.getByText(L('launch')));
        fireEvent.click(screen.getByText(L('play')));

        expect(launchBattle).toHaveBeenCalledWith('b1');
        expect(playTrack).toHaveBeenCalledWith('t1');
    });

    it('adds picked battle and track ids', () => {
        const onChange = setup();

        fireEvent.click(screen.getByText(L('addBattle')));
        fireEvent.click(screen.getByText('pick-battle'));
        fireEvent.click(screen.getByText(L('addTrack')));
        fireEvent.click(screen.getByText('pick-track'));

        expect(onChange).toHaveBeenCalledWith({ battleIds: ['b1', 'b2'] });
        expect(onChange).toHaveBeenCalledWith({ trackIds: ['t1', 't2'] });
    });

    it('removes a linked battle', () => {
        const onChange = setup();

        fireEvent.click(screen.getAllByLabelText(L('remove'))[0]);

        expect(onChange).toHaveBeenCalledWith({ battleIds: [] });
    });

    it('disables add at the link limit', () => {
        const ids = Array.from(
            { length: LOCATION_LINKS_MAX },
            (_, i) => `x${i}`
        );

        setup({ battleIds: ids, trackIds: [] });

        expect(
            (
                screen
                    .getByText(L('addBattle'))
                    .closest('button') as HTMLButtonElement
            ).disabled
        ).toBe(true);
    });

    it('marks a missing item and offers no actions for it', () => {
        hook({ battles: [{ id: 'b1', item: null }] });

        setup();

        expect(screen.getByText(L('missing'))).toBeTruthy();
        expect(screen.queryByText(L('launch'))).toBeNull();
    });

    it('shows an error with retry and hides rows so nothing looks missing', () => {
        hook({ error: new Error('boom') });

        setup();

        expect(screen.queryByText(L('missing'))).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: /retry/i }));

        expect(retry).toHaveBeenCalled();
    });
});
