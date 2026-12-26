// @vitest-environment happy-dom

import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ActionDock } from '../ActionDock';

import '@/lib/test/install-systems';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render as renderUk } from '@/lib/i18n/test/render-uk';
import { showDock } from '@/lib/utils/battle/view/dock/dock-status';
import type { BattleParticipant } from '@/types/battle';

enableRealIntl();

const render = (ui: React.ReactElement) =>
    renderUk(ui, { wrapper: fakeScene().wrapper });

const base = {
    status: { actionUsed: false, bonusAvailable: true, reactionAvailable: true, exhausted: false },
    economy: { bonusAction: true, reaction: true },
    turn: { phase: 'acting' as const },
    on: { actions: vi.fn(), end: vi.fn() },
};

const diamonds = (c: HTMLElement) =>
    c.querySelectorAll('[data-state="ready"],[data-state="spent"]');

describe('ActionDock', () => {
    afterEach(cleanup);

    it('diamonds follow economy flags', () => {
        const { container } = render(
            <ActionDock
                {...base}
                economy={{ bonusAction: false, reaction: false }}
            />
        );

        expect(diamonds(container)).toHaveLength(1);
    });

    it('all three diamonds when economy allows', () => {
        const { container } = render(<ActionDock {...base} />);

        expect(diamonds(container)).toHaveLength(3);
    });

    it('used action stays visible, spent and labelled', () => {
        const { container } = render(
            <ActionDock
                {...base}
                status={{ ...base.status, actionUsed: true }}
            />
        );

        expect(container.querySelector('[data-state="spent"]')).not.toBeNull();
        expect(screen.getByText('використано')).toBeTruthy();
    });

    it('end turn is always available and highlighted once exhausted', () => {
        const { rerender } = render(<ActionDock {...base} />);

        const idle = screen.getByText('Кінець ходу').closest('button');

        expect(idle?.hasAttribute('data-exhausted')).toBe(false);

        rerender(
            <ActionDock
                {...base}
                status={{ ...base.status, exhausted: true }}
            />
        );

        expect(
            screen
                .getByText('Кінець ходу')
                .closest('button')
                ?.hasAttribute('data-exhausted')
        ).toBe(true);

        fireEvent.click(screen.getByText('Кінець ходу'));

        expect(base.on.end).toHaveBeenCalled();
    });

    it('has no glass backing and a hexagon action button', () => {
        const { container } = render(<ActionDock {...base} />);

        expect(container.querySelector('.hud-glass')).toBeNull();
        expect(
            container.querySelector('[data-tour="battle.turn-controls"]')
                ?.className
        ).toContain('hud-act');
    });

    it('countdown keeps its content and hides the action bar', () => {
        render(
            <ActionDock {...base} turn={{ phase: 'countdown' }}>
                <div data-testid="countdown" />
            </ActionDock>
        );

        expect(screen.getByTestId('countdown')).toBeTruthy();
        expect(screen.queryByText('Дія')).toBeNull();
    });

    it('does not show without a hero or in readOnly', () => {
        const hero = {} as BattleParticipant;

        expect(showDock(null, false)).toBe(false);
        expect(showDock(hero, true)).toBe(false);
        expect(showDock(hero, false)).toBe(true);
    });
});
