// @vitest-environment happy-dom

import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MapCameraControls } from '../../map/camera/MapCameraControls';
import { ActionDock } from '../../turn/dock/ActionDock';

import '@/lib/test/install-systems';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { resetHudVisibility } from '@/lib/hooks/battle/scene/hud/useHudVisibility';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render as renderUk } from '@/lib/i18n/test/render-uk';

enableRealIntl();

const render = (ui: React.ReactElement) =>
    renderUk(ui, { wrapper: fakeScene().wrapper });

const props = {
    status: {
        actionUsed: false,
        bonusAvailable: true,
        exhausted: false,
        reactionAvailable: true,
    },
    economy: { bonusAction: true, reaction: true },
    turn: { phase: 'acting' as const },
    on: { actions: vi.fn(), end: vi.fn() },
};

describe('dock click-through', () => {
    beforeEach(resetHudVisibility);

    afterEach(() => {
        cleanup();
        resetHudVisibility();
    });

    it('action button fires its handler', () => {
        render(<ActionDock {...props} />);

        fireEvent.click(screen.getByRole('button', { name: 'Дія' }));

        expect(props.on.actions).toHaveBeenCalled();
    });

    it('dock root lets clicks through; only its children capture them', () => {
        const { container } = render(
            <ActionDock {...props}>
                <p>note</p>
            </ActionDock>
        );

        const root = container.querySelector('[data-slot="action-dock"]');

        expect(root?.className).toContain('pointer-events-none');
        expect(root?.className).toContain('*:pointer-events-auto');
        expect(screen.getByText('note').parentElement?.className).toContain(
            'w-[460px]'
        );
    });

    it('zoom buttons stay clickable and sit in the top-right row beside the rail', () => {
        const onZoomIn = vi.fn();

        const { container } = render(
            <MapCameraControls
                onZoomIn={onZoomIn}
                onZoomOut={vi.fn()}
                onRecenter={vi.fn()}
                zoom={1}
                canRecenter={false}
                userMoved={false}
                phone={false}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'Збільшити мапу' }));

        expect(onZoomIn).toHaveBeenCalled();
        expect(
            (container.firstElementChild as HTMLElement).className
        ).toContain('top-2');
    });
});
