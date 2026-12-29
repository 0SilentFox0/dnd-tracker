// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    type HudHost,
    HudSlotContext,
    HudTargetsContext,
} from '@/components/common/hud-grid/hud-slot-context';
import { InHudHost } from '@/components/common/hud-grid/InHudHost';
import { render } from '@/components/ui/__tests__/uk-intl';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ModeSwitch } from '@/components/world/editor/ModeSwitch';
import { MapOverlay } from '@/components/world/map/view/MapOverlay';
import { WorldSceneHeading } from '@/components/world/nav/WorldJourneyHud';
import type { WorldMapGeometry } from '@/lib/hooks/world';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';

enableRealIntl();

afterEach(cleanup);

const geometry = {
    viewport: { zoom: 1, zoomBy: vi.fn(), reset: vi.fn() },
    minZoom: 1,
} as unknown as WorldMapGeometry;

const host = (flow: 'row' | 'col'): HudHost => {
    const el = document.body.appendChild(document.createElement('div'));

    return { el, value: { side: 'right', flow, px: { w: 60, h: 300 } } };
};

const tree = (targets: Record<string, HudHost> | null) => (
    <HudTargetsContext value={targets}>
        <div data-testid="map">
            <MapOverlay geometry={geometry} />
        </div>
        <InHudHost id="legend">
            <span>legend</span>
        </InHudHost>
    </HudTargetsContext>
);

describe('world blocks in the grid', () => {
    it('move into their slots without remounting the map', () => {
        const view = render(tree(null));

        const map = screen.getByTestId('map');

        expect(map.querySelector('[data-tour="world.zoom"]')).not.toBeNull();

        const zoom = host('col');

        const legend = host('row');

        view.rerender(tree({ zoom, legend }));

        expect(screen.getByTestId('map')).toBe(map);
        expect(legend.el.textContent).toBe('legend');

        const strip = zoom.el.querySelector('[data-tour="world.zoom"]');

        expect(strip?.className).toContain('flex-col');
        expect(strip?.className).not.toContain('absolute');
    });
});

describe('a copy of a world block', () => {
    const path = (
        <InHudHost
            id="crumbs"
            copy={
                <WorldSceneHeading copy>
                    <span>second</span>
                </WorldSceneHeading>
            }
        >
            <WorldSceneHeading>
                <span data-tour="world.crumbs">first</span>
            </WorldSceneHeading>
        </InHudHost>
    );

    it('is drawn in its own slot, without the heading and the tour anchor', () => {
        const crumbs = host('row');

        const second = host('row');

        render(
            <HudTargetsContext value={{ crumbs, 'crumbs~2': second }}>
                {path}
            </HudTargetsContext>
        );

        expect(second.el.textContent).toBe('second');
        expect(crumbs.el.querySelector('h1')).not.toBeNull();
        expect(second.el.querySelector('h1')).toBeNull();
        expect(second.el.querySelector('[data-tour]')).toBeNull();
    });

    it('is not drawn without the grid', () => {
        render(<HudTargetsContext value={null}>{path}</HudTargetsContext>);

        expect(screen.queryByText('second')).toBeNull();
    });
});

describe('the mode switch in a slot', () => {
    it.each([
        ['col', 'flex-col'],
        ['row', 'hud-tool-col-h'],
    ] as const)('follows a %s slot', (flow, cls) => {
        render(
            <TooltipProvider>
                <HudSlotContext
                    value={{ side: 'right', flow, px: { w: 66, h: 300 } }}
                >
                    <ModeSwitch value="build" onChange={vi.fn()} />
                </HudSlotContext>
            </TooltipProvider>
        );

        expect(screen.getByRole('group').className).toContain(cls);
    });
});
