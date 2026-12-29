// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { InitiativeTrack } from '@/components/battle/participants/InitiativeTrack';
import { HudSlotContext } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { currentRoundQueue } from '@/lib/utils/battle/view';

enableRealIntl();

describe('InitiativeTrack line', () => {
    afterEach(cleanup);

    it('marks only the active participant with data-current', () => {
        const scene = fakeScene();

        const { container } = render(<InitiativeTrack />, {
            wrapper: scene.wrapper,
        });

        const current = container.querySelectorAll('[data-current]');

        expect(current.length).toBe(1);
        expect(
            current[0].querySelector('[data-fx-participant]')
        ).not.toBeNull();
    });

    it('centres the active participant instantly on first render', () => {
        const scroll = vi.fn();

        vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(
            scroll
        );

        const scene = fakeScene();

        render(<InitiativeTrack />, { wrapper: scene.wrapper });

        expect(scroll).toHaveBeenCalledWith(
            expect.objectContaining({ inline: 'center', behavior: 'auto' })
        );
    });

    it('a click goes to the open aim or opens the participant, never past the aim', () => {
        const scene = fakeScene();

        const { container } = render(<InitiativeTrack />, {
            wrapper: scene.wrapper,
        });

        fireEvent.click(container.querySelector('[data-current]') as Element);

        expect(scene.value.openParticipant).toHaveBeenCalledWith('me');
        expect(scene.value.select).not.toHaveBeenCalled();
    });

    it('shows the name of the active participant only', () => {
        render(<InitiativeTrack />, { wrapper: fakeScene().wrapper });

        expect(screen.getByText('Фрейда')).toBeTruthy();
        expect(screen.queryByText('Гоблін')).toBeNull();
    });

    it('lays portraits in one flat row without transforms', () => {
        const { container } = render(<InitiativeTrack />, {
            wrapper: fakeScene().wrapper,
        });

        expect(container.querySelector('[style*="transform"]')).toBeNull();
    });

    it('shows only the current round without onReorder', () => {
        const { container } = render(<InitiativeTrack />, {
            wrapper: fakeScene({ isMyTurn: false }).wrapper,
        });

        expect(
            container.querySelectorAll('button:not([data-next-round-toggle])')
                .length
        ).toBe(2);
        expect(container.querySelector('[data-round-divider]')).toBeNull();
    });

    it('shows the full queue with a round divider when onReorder is given', () => {
        const { container } = render(<InitiativeTrack onReorder={vi.fn()} />, {
            wrapper: fakeScene({ isMyTurn: false }).wrapper,
        });

        expect(container.querySelectorAll('button').length).toBe(5);
        expect(container.querySelector('[data-round-divider]')).not.toBeNull();
    });

    it('toggle reveals and hides the next round without onReorder', () => {
        const { container } = render(<InitiativeTrack />, {
            wrapper: fakeScene({ isMyTurn: false }).wrapper,
        });

        const toggle = container.querySelector(
            '[data-next-round-toggle]'
        ) as Element;

        expect(toggle.getAttribute('aria-pressed')).toBe('false');

        fireEvent.click(toggle);

        expect(toggle.getAttribute('aria-pressed')).toBe('true');
        expect(container.querySelector('[data-round-divider]')).not.toBeNull();

        fireEvent.click(toggle);

        expect(container.querySelector('[data-round-divider]')).toBeNull();
    });

    it('has no toggle when there is no next round', () => {
        const scene = fakeScene({ isMyTurn: false });

        scene.value.turn.queue = currentRoundQueue(scene.value.turn.queue);

        const { container } = render(<InitiativeTrack />, {
            wrapper: scene.wrapper,
        });

        expect(container.querySelector('[data-next-round-toggle]')).toBeNull();
    });

    it('has no toggle with onReorder', () => {
        const { container } = render(<InitiativeTrack onReorder={vi.fn()} />, {
            wrapper: fakeScene({ isMyTurn: false }).wrapper,
        });

        expect(container.querySelector('[data-next-round-toggle]')).toBeNull();
    });

    it('a copy shows the same queue as the original, without drag', () => {
        const { container } = render(
            <InitiativeTrack copy onReorder={vi.fn()} />,
            { wrapper: fakeScene({ isMyTurn: false }).wrapper }
        );

        expect(container.querySelectorAll('button').length).toBe(5);
        expect(container.querySelector('[data-round-divider]')).not.toBeNull();
        expect(container.querySelector('[data-pid]')).toBeNull();
    });

    it('vertical compact track with onReorder is draggable and has no toggle', () => {
        const { container } = render(
            <InitiativeTrack compact vertical onReorder={vi.fn()} />,
            { wrapper: fakeScene({ isMyTurn: false }).wrapper }
        );

        expect(container.querySelectorAll('[data-pid]').length).toBe(5);
        expect(container.querySelector('[data-next-round-toggle]')).toBeNull();
    });
});

describe('InitiativeTrack layouts', () => {
    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
    });

    const sizes = (container: HTMLElement) =>
        [
            ...container.querySelectorAll<HTMLElement>('[data-fx-participant]'),
        ].map((el) => el.style.width);

    it('takes the portrait size of its slot', () => {
        const widths = (portrait?: number) => {
            const { container, unmount } = render(
                <HudSlotContext
                    value={{
                        side: 'top',
                        flow: 'row',
                        px: { w: 800, h: 200 },
                        portrait,
                    }}
                >
                    <InitiativeTrack />
                </HudSlotContext>,
                { wrapper: fakeScene().wrapper }
            );

            const found = sizes(container);

            unmount();

            return found;
        };

        expect(widths(1.5)).toEqual(
            widths().map((width) => `${parseInt(width) * 1.5}px`)
        );
    });

    it('a wrapped track fits its longest round into one row', () => {
        vi.stubGlobal(
            'ResizeObserver',
            class {
                constructor(
                    private cb: (
                        e: { contentRect: { width: number; height: number } }[]
                    ) => void
                ) {}
                observe() {
                    this.cb([{ contentRect: { width: 120, height: 40 } }]);
                }
                disconnect() {}
                unobserve() {}
            }
        );

        const { container } = render(
            <InitiativeTrack wrap onReorder={vi.fn()} />,
            { wrapper: fakeScene({ isMyTurn: false }).wrapper }
        );

        expect(sizes(container)).toEqual([
            '30px',
            '24px',
            '24px',
            '24px',
            '24px',
        ]);
        expect(
            container.querySelector('[data-round-divider]')
        ).toHaveTextContent('IV');
    });

    it.each([
        [{}, ['48px', '38px']],
        [{ wrap: true }, ['44px', '38px']],
        [{ compact: true }, ['24px', '19px']],
        [{ compact: true, vertical: true }, ['46px', '40px']],
    ])('portrait sizes of %o before the first measure', (layout, expected) => {
        const { container } = render(<InitiativeTrack {...layout} />, {
            wrapper: fakeScene({ isMyTurn: false }).wrapper,
        });

        expect(sizes(container)).toEqual(expected);
    });

    it('a vertical track scrolls down its own axis', () => {
        const scroll = vi
            .spyOn(Element.prototype, 'scrollIntoView')
            .mockImplementation(() => undefined);

        render(<InitiativeTrack vertical />, {
            wrapper: fakeScene().wrapper,
        });

        expect(scroll).toHaveBeenCalledWith({
            inline: 'nearest',
            block: 'center',
            behavior: 'auto',
        });
    });
});
