// @vitest-environment happy-dom

import { cleanup, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MapToolPalette } from '../../MapToolPalette';

import '@/lib/test/install-systems';
import { TooltipProvider } from '@/components/ui/tooltip';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';

const probe = vi.hoisted(() => ({ mounts: 0 }));

vi.mock('@/components/battle/modes', async () => {
    const { useEffect } = await import('react');

    const Toolbar = () => {
        useEffect(() => {
            probe.mounts += 1;
        }, []);

        return <button type="button">Мод-кнопка</button>;
    };

    const ui = { hidesTerrain: true, Toolbar };

    return { modeUiOf: () => ui };
});

enableRealIntl();

afterEach(cleanup);

const noop = () => {};

const scene = {
    map: { cols: 4, rows: 4, background: null, opacity: 0.3 },
    edgesLinked: false,
    placement: { active: false, toggle: noop },
    terrainTool: { active: false, close: noop, selectBrush: noop, brush: {} },
    modeTools: { raw: {}, toolActive: false, paletteOpen: false },
} as never;

const renderPalette = () =>
    render(
        <TooltipProvider>
            <MapToolPalette
                scene={scene}
                mode="advanced"
                inUse={new Set()}
                phone={false}
            />
        </TooltipProvider>
    );

describe('MapToolPalette mode group', () => {
    it('hides terrain groups and keeps the mode toolbar mounted while the flyout is closed', () => {
        const view = renderPalette();

        expect(view.queryByRole('button', { name: 'Малювання' })).toBeNull();

        const group = view.getByRole('button', { name: 'Тип карти' });

        const toolbarButton = () =>
            view.container.querySelector('[data-palette-flyout="mode"] button');

        expect(toolbarButton()).toBeTruthy();
        expect(
            view.container
                .querySelector('[data-palette-flyout="mode"]')
                ?.hasAttribute('hidden')
        ).toBe(true);

        fireEvent.click(group);
        fireEvent.click(group);

        expect(toolbarButton()).toBeTruthy();
        expect(probe.mounts).toBe(1);
    });
});
