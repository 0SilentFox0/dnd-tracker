import { beforeAll, describe, expect, it, vi } from 'vitest';

const cull = vi.hoisted(() => ({ on: true }));

vi.mock('@/lib/utils/canvas/terrain/settlement/bounds', async (original) => {
    const real = await original<typeof import('@/lib/utils/canvas/terrain/settlement/bounds')>();

    return {
        ...real,
        itemsIn: (...a: Parameters<typeof real.itemsIn>) => (cull.on ? real.itemsIn(...a) : a[0]),
        meets: (...a: Parameters<typeof real.meets>) => !cull.on || real.meets(...a),
    };
});

vi.mock('@/lib/utils/canvas/terrain/settlement/ground/dots', async (original) => {
    const real = await original<typeof import('@/lib/utils/canvas/terrain/settlement/ground/dots')>();

    return {
        ...real,
        eachDot: (...[dots, area, ...rest]: Parameters<typeof real.eachDot>) => real.eachDot(dots, cull.on ? area : undefined, ...rest),
    };
});

import { CELL, type CellCanvas, cellCanvas } from '@/lib/utils/canvas/terrain/settlement/__tests__/cell-canvas';
import { fullSettlement, settlementImages, SPRITE_FILES } from '@/lib/utils/canvas/terrain/settlement/__tests__/full-settlement';
import { boundsOf, ITEM_KEYS, SPRITE_ASPECT } from '@/lib/utils/canvas/terrain/settlement/bounds';
import { createShadowCache } from '@/lib/utils/canvas/terrain/settlement/filter';
import { createLayerPainter } from '@/lib/utils/canvas/terrain/settlement/render/layer-painter';
import { TILE } from '@/lib/utils/canvas/terrain/settlement/render/tile-surface';
import type { Box, StyleKey } from '@/lib/utils/canvas/terrain/settlement/style';
import type { StampLook } from '@/types/maps/terrain';

let images: Map<string, TexImageSource>;

beforeAll(async () => {
    images = await settlementImages();
});

const LOOKS: { st: StyleKey; look: StampLook; sprites: boolean }[] = [
    { st: 'c', look: 'painted', sprites: true },
    { st: 'c', look: 'painted', sprites: false },
    { st: 'c', look: 'schematic', sprites: false },
    { st: 'p', look: 'schematic', sprites: false },
];

describe('a part of a settlement', () => {
    const s = fullSettlement();

    it('the settlement of the test has every kind of item', () => {
        const village = fullSettlement('village');

        expect(ITEM_KEYS.filter((key) => s[key].length + village[key].length === 0)).toEqual([]);
    });

    for (const { st, look, sprites } of LOOKS) {
        it.each(['city', 'village'] as const)(`leaves out only what cannot be seen in it: %s, ${st}, ${look}, sprites ${sprites}`, (kind) => {
            const model = kind === 'city' ? s : fullSettlement('village');

            const painter = createLayerPainter(cellCanvas);

            painter.setImages(new Map([...images].filter(([key]) => sprites || !SPRITE_FILES.some(({ file }) => file === key))));
            painter.setStyle(st, look);
            painter.buildTextures();

            const scale = 2;

            const shadows = createShadowCache(cellCanvas);

            const paint = (area: Box, on: boolean) => {
                cull.on = on;

                const [base, top] = [cellCanvas(TILE, TILE), cellCanvas(TILE, TILE)];

                painter.paint(model, { base, top, scale, origin: [area[0], area[1]], area, shadows: shadows.get }, true);
                cull.on = true;

                return [base, top].map((c) => (c as unknown as CellCanvas).cells);
            };

            const wrong: string[] = [];

            for (let y = 0; y < model.h; y += TILE / scale) {
                for (let x = 0; x < model.w; x += TILE / scale) {
                    const area: Box = [x, y, x + TILE / scale, y + TILE / scale];

                    const [part, whole] = [paint(area, true), paint(area, false)];

                    part.forEach((cells, layer) =>
                        cells.forEach((v, i) => {
                            if (v !== whole[layer][i]) wrong.push(`${layer ? 'top' : 'ground'} ${x + ((i % (TILE / CELL)) * CELL) / scale},${y + (Math.floor(i / (TILE / CELL)) * CELL) / scale}`);
                        })
                    );
                }
            }

            expect(wrong.slice(0, 12)).toEqual([]);
        }, 60_000);
    }

    it('knows the longest sprites', () => {
        const longest = (test: RegExp) =>
            Math.max(
                ...SPRITE_FILES.filter(({ cat }) => test.test(cat)).map(({ file }) => {
                    const { width, height } = images.get(file) as { width: number; height: number };

                    return height / width;
                })
            );

        expect(longest(/poplar/)).toBeLessThanOrEqual(SPRITE_ASPECT.poplar);
        expect(longest(/bush|tree-(?!poplar)/)).toBeLessThanOrEqual(SPRITE_ASPECT.tree);
        expect(longest(/grave|sign/)).toBeLessThanOrEqual(SPRITE_ASPECT.tall);
        expect(longest(/boat|ship/)).toBeLessThanOrEqual(SPRITE_ASPECT.boat);
        expect(longest(/barrel|cart|forge|hay|stall|well|watermill|windmill/)).toBeLessThanOrEqual(SPRITE_ASPECT.prop);
    });

    it('an item keeps its bounds', () => {
        expect(boundsOf('houses', s.houses[0])).toBe(boundsOf('houses', s.houses[0]));
    });
});
