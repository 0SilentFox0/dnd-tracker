// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DemoBanner } from '@/components/campaigns/demo';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';

const reset = vi.hoisted(() => ({
    mutateAsync: vi.fn(),
    isPending: false,
}));

const nav = vi.hoisted(() => ({ pathname: '/campaigns/c1' }));

vi.mock('@/lib/hooks/demo', () => ({ useResetDemo: () => reset }));

vi.mock('next/navigation', () => ({ usePathname: () => nav.pathname }));

const open = async () => {
    fireEvent.click(
        screen.getByRole('button', { name: 'demoTours.banner.reset' })
    );

    await screen.findByText('demoTours.banner.confirmDescription');
};

describe('DemoBanner', () => {
    beforeEach(() => {
        reset.isPending = false;
        nav.pathname = '/campaigns/c1';
        reset.mutateAsync.mockReset().mockResolvedValue(undefined);
    });

    afterEach(cleanup);

    it('exposes the tour anchor on the reset button', () => {
        renderWithConfirm(<DemoBanner campaignId="c1" />);
        expect(
            screen
                .getByRole('button', { name: 'demoTours.banner.reset' })
                .getAttribute('data-tour')
        ).toBe('demo.reset');
    });

    it('is hidden on the full-bleed battle screen', () => {
        nav.pathname = '/campaigns/c1/battles/b1';
        renderWithConfirm(<DemoBanner campaignId="c1" />);
        expect(screen.queryByRole('note')).toBeNull();
    });

    it('asks for confirmation before resetting', async () => {
        renderWithConfirm(<DemoBanner campaignId="c1" />);
        await open();
        expect(reset.mutateAsync).not.toHaveBeenCalled();
    });

    it('resets after confirmation', async () => {
        renderWithConfirm(<DemoBanner campaignId="c1" />);
        await open();
        fireEvent.click(
            screen.getByRole('button', { name: 'demoTours.banner.confirm' })
        );
        await waitFor(() => expect(reset.mutateAsync).toHaveBeenCalledTimes(1));
    });

    it('does not reset when cancelled', async () => {
        renderWithConfirm(<DemoBanner campaignId="c1" />);
        await open();
        fireEvent.click(screen.getByRole('button', { name: /cancel/ }));
        await waitFor(() =>
            expect(
                screen.queryByText('demoTours.banner.confirmDescription')
            ).toBeNull()
        );
        expect(reset.mutateAsync).not.toHaveBeenCalled();
    });

    it('disables the button while a reset is pending', () => {
        reset.isPending = true;
        renderWithConfirm(<DemoBanner campaignId="c1" />);
        expect(
            (
                screen.getByRole('button', {
                    name: 'demoTours.banner.reset',
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true);
    });
});
