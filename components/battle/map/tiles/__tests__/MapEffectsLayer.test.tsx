// @vitest-environment happy-dom

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { MapEffectsLayer } from '../MapEffectsLayer';

import { TILE_CATALOG } from '@/lib/constants/tilesets/catalog';

afterEach(cleanup);

const flame = TILE_CATALOG.find((tile) => tile.effectKind === 'fire')!;

const cells = new Uint16Array(256);

cells[0] = flame.id;
cells[1] = flame.id;

const drawn = (seen?: (ReadonlySet<string> | null | undefined)[]) => {
    const { container } = render(
        <MapEffectsLayer
            chunks={{ effects: { '0:0': cells } }}
            window={{ x: 0, y: 0, cols: 4, rows: 4 }}
            map={{ cols: 4, rows: 4 }}
            cellPx={10}
            seen={seen}
        />
    );

    return [
        ...container.querySelectorAll<HTMLElement>('.map-spell-effect-cell'),
    ].map((cell) => cell.style.left);
};

describe('MapEffectsLayer', () => {
    it('draws every painted effect when nothing hides the map', () => {
        expect(drawn()).toEqual(['0px', '10px']);
        expect(drawn([undefined, null])).toEqual(['0px', '10px']);
    });

    it('draws no effect in a cell the viewer does not see: the layer lies over the fog', () => {
        expect(drawn([new Set(['1:0'])])).toEqual(['10px']);
        expect(drawn([new Set(['1:0']), new Set(['0:0'])])).toEqual([]);
    });
});
