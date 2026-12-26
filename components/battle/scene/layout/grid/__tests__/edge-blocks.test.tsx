// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { MapToolsContext } from '@/components/battle/map/panels/MapToolsContext';
import { PaletteFlyout } from '@/components/battle/map/panels/palette/PaletteFlyout';
import { InitiativeTrack } from '@/components/battle/participants/InitiativeTrack';
import { BattleTopBar } from '@/components/battle/scene/layout/BattleTopBar';
import {
    HudSlotContext,
    HudSlotTargetsContext,
    type HudSlotValue,
} from '@/components/battle/scene/layout/grid/hud-slot-context';
import { InHudHost } from '@/components/battle/scene/layout/grid/InHudHost';
import { BattleSettingsButton } from '@/components/battle/scene/top/BattleSettingsButton';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

enableRealIntl();

vi.stubGlobal(
    'ResizeObserver',
    class {
        observe() {}
        disconnect() {}
        unobserve() {}
    }
);

const slot = (over: Partial<HudSlotValue>): HudSlotValue => ({
    side: 'left',
    flow: 'row',
    px: { w: 400, h: 100 },
    ...over,
});

const inSlot = (value: HudSlotValue, node: ReactNode, isDM = true) => {
    const scene = fakeScene({ isDM });

    return {
        ...render(<HudSlotContext value={value}>{node}</HudSlotContext>, {
            wrapper: scene.wrapper,
        }),
        scene,
    };
};

describe('edge blocks in the grid', () => {
    afterEach(cleanup);

    it('a tall block gets a column of initiative', () => {
        const { container } = inSlot(
            slot({ flow: 'col', px: { w: 70, h: 400 } }),
            <InitiativeTrack />
        );

        expect(
            container.querySelector('[data-tour="battle.initiative"]')
                ?.className
        ).toContain('flex-col');
    });

    it('a narrow top block keeps a short, working next turn button', () => {
        const { scene } = inSlot(
            slot({ px: { w: 300, h: 50 } }),
            <BattleTopBar />
        );

        const button = screen.getByRole('button', { name: /Завершити/ });

        expect(button.textContent).toBe('Далі');

        fireEvent.click(button);

        expect(scene.value.actions.nextTurn.mutate).toHaveBeenCalled();
    });

    it('a submenu of tools on the right opens to the left', () => {
        const { container } = inSlot(
            slot({ side: 'right' }),
            <PaletteFlyout
                group={{
                    id: 'draw',
                    label: 'Малювати',
                    icon: () => null,
                    active: false,
                    items: [],
                }}
                phone={false}
                open
                onPicked={vi.fn()}
            />
        );

        expect(
            container.querySelector('[data-palette-flyout]')?.className
        ).toContain('right-[calc(100%+0.375rem)]');
    });

    it('what belongs to a slot that is not there is not drawn', () => {
        const { container } = render(
            <HudSlotTargetsContext value={{}}>
                <InHudHost id="tools">
                    <span data-mini="" />
                </InHudHost>
            </HudSlotTargetsContext>
        );

        expect(container.querySelector('[data-mini]')).toBeNull();
    });

    it('the settings menu shows the fog switches in the grid', () => {
        const set = vi.fn();

        inSlot(
            slot({ side: 'top' }),
            <MapToolsContext
                value={{
                    followTurn: {} as never,
                    fogTool: undefined as never,
                    fogView: { remember: null, share: { on: false, set } },
                }}
            >
                <BattleSettingsButton />
            </MapToolsContext>
        );

        fireEvent.click(
            screen.getByRole('button', { name: /Налаштування/ })
        );

        fireEvent.click(screen.getByRole('checkbox'));

        expect(set).toHaveBeenCalledWith(true);
    });
});
