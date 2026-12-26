// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ShowControlBar } from '../ShowControlBar';

import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { LiveInkBarModel, ShowControl } from '@/lib/hooks/show';
import type { ShowState } from '@/types/media/show';

vi.mock('next-intl', () => ({
    useTranslations: () => {
        const t = (k: string) => k;

        t.rich = (k: string) => k;

        return t;
    },
}));
vi.mock('@/lib/hooks/show', () => ({
    useDeck: () => ({
        data: { id: 'd1', slides: [{ id: 's1' }, { id: 's2' }] },
    }),
}));
vi.mock('@/components/show/stage/live/LiveInkBar', () => ({
    LiveInkBar: () => <div data-testid="ink-bar" />,
}));
vi.mock('@/components/show/stage/ShowDeckStrip', () => ({
    ShowDeckStrip: () => <ol data-testid="deck-strip" />,
}));

afterEach(cleanup);

const at = (id: string) =>
    ({ deckId: 'd1', slide: { id } }) as unknown as ShowState;

const setup = (show: ShowState, extra: object = {}) => {
    const control = { send: vi.fn(), pending: false } as unknown as ShowControl;

    renderWithConfirm(
        <ShowControlBar
            campaignId="c1"
            show={show}
            control={control}
            {...extra}
        />
    );

    return control;
};

describe('ShowControlBar', () => {
    it('compact renders the console button', () => {
        const onOpenPanel = vi.fn();

        setup(at('s1'), { compact: true, onOpenPanel });

        fireEvent.click(screen.getByRole('button', { name: 'rail.open' }));

        expect(onOpenPanel).toHaveBeenCalled();
        expect(screen.queryByTestId('deck-strip')).toBeNull();
    });

    it('full mode disables next on the last slide', () => {
        setup(at('s2'));

        expect(
            (screen.getByRole('button', { name: 'transport.next' }) as HTMLButtonElement)
                .disabled
        ).toBe(true);
        expect(screen.getByTestId('deck-strip')).toBeTruthy();
    });

    it('end asks for confirmation then sends', async () => {
        const control = setup(at('s1'));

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

    it('renders the ink bar in both layouts only with a live model', () => {
        const live = {} as LiveInkBarModel;

        setup(at('s1'));

        expect(screen.queryByTestId('ink-bar')).toBeNull();
        cleanup();

        setup(at('s1'), { live });

        expect(screen.getByTestId('ink-bar')).toBeTruthy();
        cleanup();

        setup(at('s1'), { live, compact: true });

        expect(screen.queryByTestId('ink-bar')).toBeNull();

        const trigger = screen.getByRole('button', { name: 'label' });

        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        fireEvent.click(trigger);

        expect(screen.getByTestId('ink-bar')).toBeTruthy();
        expect(trigger.getAttribute('aria-expanded')).toBe('true');
        expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');
    });

    it('wide bar is one framed row', () => {
        setup(at('s1'));

        const bar = document.querySelector('[data-show-console]')!;

        expect(bar.className).toContain('hud-frame-panel');
        expect(bar.className).toContain('h-[7.5rem]');
    });
});
