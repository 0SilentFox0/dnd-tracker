// @vitest-environment happy-dom
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MapMinimap } from '../camera/MapMinimap';
import { coversMap } from '../stage/useSeenMap';

import { BattleMap } from '@/components/battle/map';
import { TooltipProvider } from '@/components/ui/tooltip';
import { render } from '@/lib/i18n/test/render-uk';
import type { BattleMapConfig } from '@/types/battle/grid';

vi.stubGlobal(
    'ResizeObserver',
    class {
        observe() {}
        disconnect() {}
        unobserve() {}
    }
);

afterEach(cleanup);

const map: BattleMapConfig = {
    cols: 4,
    rows: 3,
    background: '/m.webp',
    opacity: 0.3,
};

const fog = (mode: 'off' | 'reveal' | 'vision', dmEditing: boolean) => ({
    mode,
    revealed: [],
    visible: new Set(['0:0']),
    explored: new Set(['0:0']),
    dmEditing,
    active: false,
    brush: 'brush' as const,
    onStroke: () => undefined,
});

const bleed = (mode: 'off' | 'reveal' | 'vision', dmEditing: boolean) =>
    render(
        <TooltipProvider>
            <BattleMap
                map={map}
                participants={[]}
                editing={{ fog: fog(mode, dmEditing), dmView: dmEditing }}
            />
        </TooltipProvider>
    ).container.querySelector('[data-map-bleed]');

describe('the blurred picture around a battle map', () => {
    it.each(['reveal', 'vision'] as const)(
        'is not drawn for a viewer under the %s fog',
        (mode) => {
            expect(bleed(mode, false)).toBeNull();
        }
    );

    it('stays for the DM and without fog', () => {
        expect(bleed('vision', true)).not.toBeNull();
        cleanup();
        expect(bleed('off', false)).not.toBeNull();
    });

    it('is not drawn under the maze fog', () => {
        const maze = { ...map, maze: {} } as BattleMapConfig;

        expect(coversMap(maze, undefined, new Set<string>())).toBe(true);
        expect(coversMap(maze, undefined, null)).toBe(false);
        expect(coversMap(map, undefined, new Set<string>())).toBe(false);
    });
});

describe('the minimap picture under fog', () => {
    const minimap = (hiddenCells: string[] | null) =>
        render(
            <MapMinimap
                map={{ ...map, gridType: 'hex' }}
                win={{ x: 0, y: 0, cols: 4, rows: 3 }}
                participants={[]}
                viewport={{ x: 0, y: 0, w: 1, h: 1 }}
                onPick={() => undefined}
                hiddenCells={hiddenCells}
                layout={{ phone: false }}
            />
        ).container;

    it('is cut to the cells: a hex map has half cells the fog path does not reach', () => {
        const container = minimap(['1:1']);

        const image = container.querySelector('image');

        const id = image?.parentElement?.getAttribute('clip-path')?.slice(5, -1);

        expect(container.querySelector(`clipPath[id="${id}"] path`)).not.toBeNull();
    });

    it('is left whole without fog', () => {
        const image = minimap(null).querySelector('image');

        expect(image?.parentElement?.hasAttribute('clip-path')).toBe(false);
    });
});
