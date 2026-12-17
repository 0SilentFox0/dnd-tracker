// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SlideMusicField } from '../SlideMusicField';

vi.mock('@/lib/hooks/music', () => ({
    useTracks: () => ({ data: [{ id: 't1', title: 'Tavern' }] }),
    useTrackPreview: () => ({
        playingId: null,
        failedId: null,
        toggle: vi.fn(),
    }),
}));

afterEach(cleanup);

describe('SlideMusicField', () => {
    it('is one row with the track title; the picker mounts only after Change', () => {
        const onChange = vi.fn();

        render(
            <SlideMusicField campaignId="c1" value="t1" onChange={onChange} />
        );

        expect(screen.getByText('Tavern')).toBeTruthy();
        expect(screen.queryByLabelText('music.trackPicker.search')).toBeNull();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'showEditor.workspace.sections.change',
            })
        );

        expect(screen.getByLabelText('music.trackPicker.search')).toBeTruthy();

        fireEvent.click(
            screen.getByRole('button', { name: 'music.trackPicker.none' })
        );

        expect(onChange).toHaveBeenCalledWith(undefined);
        expect(screen.queryByLabelText('music.trackPicker.search')).toBeNull();
    });

    it('shows "no track" when nothing is picked', () => {
        render(
            <SlideMusicField
                campaignId="c1"
                value={undefined}
                onChange={vi.fn()}
            />
        );

        expect(screen.getByText('music.trackPicker.none')).toBeTruthy();
    });
});
