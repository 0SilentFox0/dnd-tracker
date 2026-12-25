import { describe, expect, it } from 'vitest';

import {
    type BattleGeometry,
    cellAtPoint,
    edgeAtPoint,
    withCellOverrides,
    withDoorToggled,
    withLightToggled,
    withWalls,
} from '@/lib/utils/terrain/battle-edit';
import { emptyScene } from '@/lib/utils/terrain/scene';

const G: BattleGeometry = { cols: 4, rows: 4, grid: 'square', size: { w: 64, h: 64 } };

const battle = () => emptyScene('battle', G.size, 'color', 1, 'grass').battle!;

describe('battle edit helpers', () => {
    it('finds the cell and the nearest edge from scene pixels', () => {
        expect(cellAtPoint(G, { x: 20, y: 5 })).toEqual({ x: 1, y: 0 });
        expect(cellAtPoint(G, { x: 70, y: 5 })).toBeNull();
        expect(edgeAtPoint(G, { x: 31, y: 8 })).toBe('1:0:e');
    });

    it.each([
        ['right', { x: 63, y: 8 }],
        ['bottom', { x: 8, y: 63 }],
        ['left', { x: 1, y: 8 }],
        ['top', { x: 8, y: 1 }],
    ])('the %s border of the map takes no wall: a battle map cannot hold one there', (_side, at) => {
        expect(edgeAtPoint(G, at)).toBeNull();
    });

    it('adds and removes walls, removing the door with the wall', () => {
        let b = withWalls(battle(), ['1:0:e'], 'add');

        b = withDoorToggled(b, '1:0:e');

        expect(b.openings['1:0:e']).toMatchObject({ kind: 'door' });
        expect(withDoorToggled(battle(), '1:0:e').openings).toEqual({});

        b = withWalls(b, ['1:0:e'], 'remove');

        expect(b.walls).toEqual({});
        expect(b.openings).toEqual({});
    });

    it('toggles a light on a cell', () => {
        const on = withLightToggled(battle(), G, { x: 1, y: 1 }, 'l1');

        expect(on.lights).toHaveLength(1);
        expect(withLightToggled(on, G, { x: 1, y: 1 }, 'l2').lights).toEqual([]);
    });

    it('sets and clears cell overrides', () => {
        const set = withCellOverrides(battle(), [{ x: 2, y: 1 }], 'none');

        expect(set.cellOverrides).toEqual({ '2:1': 'none' });
        expect(withCellOverrides(set, [{ x: 2, y: 1 }], null).cellOverrides).toEqual({});
    });
});
