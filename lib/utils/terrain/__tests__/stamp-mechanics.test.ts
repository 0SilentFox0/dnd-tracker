import path from 'node:path';
import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';

import { STAMP_BLOCKING, STAMP_CATALOG } from '@/lib/constants/terrain';
import { parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { cellCenter, mapSize } from '@/lib/utils/battle/grid/layout';
import { drawnStamps } from '@/lib/utils/canvas/terrain/__tests__/drawn-stamps';
import { deriveTerrainMechanics } from '@/lib/utils/terrain/mechanics';
import { emptyScene } from '@/lib/utils/terrain/scene';
import { centredStamp } from '@/lib/utils/terrain/stamp-box';
import type { GridKind } from '@/types/battle/grid';
import type { TerrainScene, TerrainStamp, TerrainStyle } from '@/types/maps/terrain';

const files = new Map<string, { width: number; height: number }>();

const sizeOf = (file: string) => files.get(file) ?? { width: 0, height: 0 };

const kinds = (['color', 'ink'] as const).flatMap((style) =>
    Object.keys(STAMP_BLOCKING).flatMap((t) => (STAMP_CATALOG[style][t] ? [{ style, t }] : []))
);

beforeAll(async () => {
    const all = kinds.flatMap(({ style, t }) => STAMP_CATALOG[style][t].variants);

    await Promise.all(
        all.map(async (file) => {
            const { width = 0, height = 0 } = await sharp(path.join('public', file)).metadata();

            files.set(file, { width, height });
        })
    );
});

function sceneOf(style: TerrainStyle, cells: number, stamps: TerrainStamp[] = [], cellOverrides: Record<string, string> = {}): TerrainScene {
    const scene = emptyScene('battle', { w: cells * 16, h: cells * 16 }, style, 1, 'grass');

    if (scene.battle) scene.battle.cellOverrides = cellOverrides;

    return { ...scene, stamps };
}

/** The picture of the only stamp of a scene, and its blocked cells as places in it: -1 to 1 from edge to edge. */
function lookAt(scene: TerrainScene, grid: GridKind = 'square') {
    const unit = mapSize({ cols: scene.size.w / 16, rows: scene.size.h / 16 }, grid);

    const [{ corners, middle }] = drawnStamps(scene, sizeOf);

    const [half, tall] = [corners[1].x - middle.x, middle.y - corners[1].y];

    const blocked = new Set(deriveTerrainMechanics({ scene, coverage: new Float32Array(0), grid }).blocked);

    const placeOf = (key: string) => {
        const c = cellCenter(parseCellKey(key), grid);

        return { u: ((c.x / unit.width) * scene.size.w - middle.x) / half, v: ((c.y / unit.height) * scene.size.h - middle.y) / tall };
    };

    return { middle, half, tall, blocked, placeOf };
}

describe('what a painted stamp blocks is where its picture is', () => {
    it.each(kinds)('$style $t: every picture, on small and large maps', ({ style, t }) => {
        const { variants, baseScale } = STAMP_CATALOG[style][t];

        variants.forEach((_, v) => {
            for (const cells of [20, 100])
                for (const k of [0.8, 1.2]) {
                    const at = { x: (cells / 2 + 0.3) * 16, y: (cells / 2 + 0.6) * 16 };

                    const scene = sceneOf(style, cells, [{ t, v, ...at, s: baseScale * k, r: 0 }]);

                    const { middle, blocked, placeOf } = lookAt(scene);

                    const home = `${Math.floor(middle.x / 16)}:${Math.floor(middle.y / 16)}`;

                    const note = `${t}/${v} at ${k} on ${cells}`;

                    expect(blocked.has(home), note).toBe(true);

                    for (const key of blocked) {
                        const { u, v: down } = placeOf(key);

                        if (key !== home) expect(Math.max(Math.abs(u), Math.abs(down)), `${note}: ${key}`).toBeLessThanOrEqual(1);
                    }

                    for (let x = 0; x < cells; x++)
                        for (let y = 0; y < cells; y++) {
                            const { u, v: down } = placeOf(`${x}:${y}`);

                            if (Math.hypot(u, down) < 0.5) expect(blocked.has(`${x}:${y}`), `${note}: ${x}:${y} is in the middle of it`).toBe(true);
                        }
                }
        });
    });

    it('on hexes too, and turned', () => {
        const scene = sceneOf('color', 100, [{ t: 'mountain-range', v: 0, x: 800, y: 800, s: 0.664, r: 0 }]);

        const { blocked, placeOf } = lookAt(scene, 'hex');

        expect(blocked.size).toBeGreaterThan(8);

        for (const key of blocked) {
            const { u, v } = placeOf(key);

            expect(Math.max(Math.abs(u), Math.abs(v))).toBeLessThanOrEqual(1);
        }

        const turned = sceneOf('color', 100, scene.stamps.map((s) => ({ ...s, r: Math.PI / 2 })));

        const { middle, blocked: across } = lookAt(turned);

        const cells = [...across].map(parseCellKey);

        const span = (of: number[]) => Math.max(...of) - Math.min(...of);

        expect(middle.x).toBeGreaterThan(800);
        expect(cells.some((c) => c.x === Math.floor(middle.x / 16) && c.y === Math.floor(middle.y / 16))).toBe(true);
        expect(span(cells.map((c) => c.y))).toBeGreaterThan(span(cells.map((c) => c.x)));
    });

    it('a saved boulder keeps its picture; blocked is the cell it is drawn in, and the hand of the DM still wins', () => {
        const saved = sceneOf('color', 20, [{ t: 'boulder', v: 2, x: 15.5 * 16, y: 2.4 * 16, s: 0.399, r: 0 }]);

        const [{ corners }] = drawnStamps(saved, sizeOf);

        expect(corners[2].y).toBeCloseTo(2.4 * 16, 3);
        expect([...lookAt(saved).blocked]).toEqual(['15:1']);

        const byHand = sceneOf('color', 20, saved.stamps, { '15:1': 'none', '15:2': 'obstacle' });

        expect([...lookAt(byHand).blocked]).toEqual(['15:2']);
    });

    it('centredStamp brings the middle of the picture to the point', () => {
        const scene = sceneOf('color', 20);

        const [{ middle }] = drawnStamps({ ...scene, stamps: [centredStamp(scene, { t: 'castle', v: 3, x: 100, y: 60, s: 0.3, r: 0.7 })] }, sizeOf);

        expect(middle.x).toBeCloseTo(100, 3);
        expect(middle.y).toBeCloseTo(60, 3);
    });
});
