// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ShowTransport } from '../ShowTransport';

import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { ShowControl } from '@/lib/hooks/show';
import type { ShowState } from '@/types/show';

vi.mock('next-intl', () => ({
    useTranslations: () => {
        const t = (k: string) => k;

        t.rich = (k: string) => k;

        return t;
    },
}));
vi.mock('@/lib/hooks/show', () => ({
    useDeck: () => ({
        data: { id: 'd1', slides: [{ id: 's1' }, { id: 's2' }, { id: 's3' }] },
    }),
}));

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const show = {
    deckId: 'd1',
    slide: { id: 's2' },
    curtain: true,
} as unknown as ShowState;

const stubCoarse = (coarse: boolean) =>
    vi.stubGlobal(
        'matchMedia',
        (q: string) =>
            ({
                matches: coarse && q.includes('coarse'),
                media: q,
                addEventListener: () => {},
                removeEventListener: () => {},
            }) as unknown as MediaQueryList
    );

const setup = (size?: 'sm' | 'lg') => {
    const control = { send: vi.fn(), pending: false } as unknown as ShowControl;

    renderWithConfirm(
        <ShowTransport
            campaignId="c1"
            show={show}
            control={control}
            size={size}
        />
    );

    return control;
};

describe('ShowTransport', () => {
    it('lg: visible Next label, pressed curtain, End asks to confirm', async () => {
        stubCoarse(false);

        const control = setup('lg');

        expect(screen.getByText('transport.nextLabel')).toBeTruthy();
        expect(
            screen
                .getByRole('button', { name: 'transport.curtain' })
                .getAttribute('aria-pressed')
        ).toBe('true');
        expect(screen.getByText('rail.keys')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'transport.end' }));
        fireEvent.click(
            await screen.findByRole('button', {
                name: 'transport.endConfirm.confirm',
            })
        );

        await waitFor(() =>
            expect(control.send).toHaveBeenCalledWith({ action: 'end' })
        );
    });

    it('lg: no keys hint on a coarse pointer', () => {
        stubCoarse(true);
        setup('lg');

        expect(screen.queryByText('rail.keys')).toBeNull();
    });

    it('default size has no visible Next text', () => {
        stubCoarse(false);
        setup();

        expect(screen.queryByText('transport.nextLabel')).toBeNull();
        expect(screen.queryByText('rail.keys')).toBeNull();
    });
});
