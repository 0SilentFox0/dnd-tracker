// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { GameClockBadge } from '../GameClockBadge';
import { GameClockControl } from '../GameClockControl';

import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';

const m = vi.hoisted(() => ({
    mutateOk: vi.fn(async () => true),
    minutes: 1500,
}));

vi.mock('@/lib/hooks/campaigns', () => ({
    useGameClock: () => ({ data: { gameMinutes: m.minutes } }),
    useAdvanceClock: () => ({ mutateOk: m.mutateOk, isPending: false }),
}));

enableRealIntl();

afterEach(cleanup);

describe('game clock UI', () => {
    it('the badge shows the day and time', async () => {
        await renderWithIntl(<GameClockBadge campaignId="c1" />, {
            locale: 'en',
            namespaces: ['rest'],
        });

        expect(screen.getByText('Day 2, 01:00')).toBeTruthy();
    });

    it('the +1 h button advances by 60 minutes', async () => {
        await renderWithIntl(<GameClockControl campaignId="c1" />, {
            locale: 'en',
            namespaces: ['rest'],
        });

        fireEvent.click(screen.getByRole('button', { name: '+1 h' }));

        expect(m.mutateOk).toHaveBeenCalledWith(60);
    });
});
