import { describe, expect, it, vi } from 'vitest';

import type { ArtAssets, ArtCtx } from '../assets';
import { edgeNoise } from '../paint-floors';
import { chunkPixelRect, paintScene } from '../paint-scene';

import {
    DEFAULT_ART,
    FLOOR_MATERIALS,
} from '@/lib/constants/map-art/materials';
import { encodeFloors } from '@/lib/utils/battle/map-art/floors';
import { emptyScene } from '@/lib/utils/battle/map-art/scene';

const gradient = () => ({ addColorStop: vi.fn() });

function context() {
    return {
        save: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        arc: vi.fn(),
        closePath: vi.fn(),
        clip: vi.fn(),
        fill: vi.fn(),
        stroke: vi.fn(),
        fillRect: vi.fn(),
        drawImage: vi.fn(),
        translate: vi.fn(),
        rotate: vi.fn(),
        setTransform: vi.fn(),
        createPattern: vi.fn(() => ({ setTransform: vi.fn() })),
        createLinearGradient: vi.fn(gradient),
        createRadialGradient: vi.fn(gradient),
    };
}

const assets: ArtAssets = { get: () => ({}) as CanvasImageSource };

const map = { cols: 4, rows: 4, gridType: 'square' } as const;

const paint = (
    ctx: ReturnType<typeof context>,
    scene = emptyScene(),
    extra = {}
) =>
    paintScene(ctx as unknown as ArtCtx, {
        scene,
        map,
        cellPx: 64,
        seed: 's',
        assets,
        ...extra,
    });

describe('paintScene', () => {
    it('fills one floor region with a single pattern', () => {
        const ctx = context();

        const scene = emptyScene();

        const cells = new Uint16Array(256);

        for (let y = 0; y < 4; y++)
            for (let x = 0; x < 4; x++) cells[y * 16 + x] = DEFAULT_ART.floor;

        scene.floors = encodeFloors({ '0:0': cells });

        paint(ctx, scene);

        expect(ctx.createPattern).toHaveBeenCalledTimes(1);
        expect(ctx.fill).toHaveBeenCalled();
    });

    it('draws an L wall as one stroked path', () => {
        const ctx = context();

        const scene = emptyScene();

        scene.walls = { '1:1:e': 'stone', '1:1:s': 'stone' };

        paint(ctx, scene);

        expect(ctx.stroke).toHaveBeenCalled();
    });

    it('leaves a door as a bare gap and sprites a window', () => {
        const door = context();

        const scene = emptyScene();

        scene.walls = { '1:1:e': 'stone' };
        scene.openings = { '1:1:e': { kind: 'door', material: 'wood' } };

        paint(door, scene);

        expect(door.drawImage).not.toHaveBeenCalled();

        const win = context();

        scene.openings = { '1:1:e': { kind: 'window', material: 'window' } };

        paint(win, scene);

        expect(win.drawImage).toHaveBeenCalledTimes(1);
    });

    it('paints nothing outside the clip', () => {
        const ctx = context();

        const big = { cols: 48, rows: 48, gridType: 'square' } as const;

        const scene = emptyScene();

        scene.walls = { '40:40:e': 'stone' };

        paintScene(ctx as unknown as ArtCtx, {
            scene,
            map: big,
            cellPx: 64,
            seed: 's',
            assets,
            clip: chunkPixelRect(0, 0, big, 64),
        });

        expect(ctx.fillRect).not.toHaveBeenCalled();
        expect(ctx.stroke).not.toHaveBeenCalled();
    });

    it('skips light gradients without lights or darkness', () => {
        const ctx = context();

        paint(ctx);

        expect(ctx.createRadialGradient).not.toHaveBeenCalled();
    });

    it('leaves darkness and glow to the live lighting layer', () => {
        const ctx = context();

        const layer = context();

        const scene = emptyScene();

        scene.ambient = { tint: '#000000', darkness: 0.6 };
        scene.lights = [
            {
                id: 'a',
                x: 100,
                y: 100,
                radius: 200,
                color: '#ffaa00',
                intensity: 1,
            },
        ];

        paint(ctx, scene, {
            createLayer: () => ({
                ctx: layer,
                canvas: {} as CanvasImageSource,
            }),
        });

        expect(layer.createRadialGradient).not.toHaveBeenCalled();
        expect(ctx.drawImage).not.toHaveBeenCalled();
        expect(ctx.createRadialGradient).not.toHaveBeenCalled();
    });
});

describe('chunkPixelRect', () => {
    it('clamps to the map', () => {
        const r = chunkPixelRect(
            0,
            0,
            { cols: 48, rows: 48, gridType: 'square' },
            64,
            1
        );

        expect(r.x).toBe(0);
        expect(r.width).toBe(17 * 64);
    });

    it('leaves animated floor cells unpainted when skipAnimated is set', () => {
        const lava = FLOOR_MATERIALS.find(
            (m) => m.key === 'floor-lava004'
        )!.code;

        const scene = emptyScene();

        const cells = new Uint16Array(256);

        cells[0] = lava;
        scene.floors = encodeFloors({ '0:0': cells });

        const painted = context();

        paint(painted, scene);

        const skipped = context();

        paint(skipped, scene, { skipAnimated: true });

        expect(painted.fill).toHaveBeenCalled();
        expect(skipped.fill).not.toHaveBeenCalled();
    });
    it('skips the texture bleed between different materials when hardEdges is set', () => {
        const lava = FLOOR_MATERIALS.find(
            (m) => m.key === 'floor-lava004'
        )!.code;

        const cells = new Uint16Array(256);

        cells[0] = DEFAULT_ART.floor;
        cells[1] = lava === DEFAULT_ART.floor ? lava + 1 : lava;

        const sceneOf = (hardEdges: boolean) => ({
            ...emptyScene(),
            floors: encodeFloors({ '0:0': cells }),
            hardEdges,
        });

        const soft = context();

        paint(soft, sceneOf(false), { skipAnimated: true });

        const hard = context();

        paint(hard, sceneOf(true), { skipAnimated: true });

        expect(soft.fill.mock.calls.length).toBeGreaterThan(
            hard.fill.mock.calls.length
        );
    });

    it('feathers a soft edge with several fading bands, deterministically', () => {
        const cells = new Uint16Array(256);

        cells[0] = DEFAULT_ART.floor;
        cells[1] = FLOOR_MATERIALS.find(
            (m) => m.code !== DEFAULT_ART.floor && !m.animation
        )!.code;

        const scene = {
            ...emptyScene(),
            floors: encodeFloors({ '0:0': cells }),
        };

        const a = context();

        const b = context();

        paint(a, scene);
        paint(b, scene);

        expect(a.lineTo.mock.calls).toEqual(b.lineTo.mock.calls);
        expect(a.fill.mock.calls.length).toBeGreaterThanOrEqual(2 + 8);
    });

    it.each(['square', 'hex'] as const)(
        'clips every soft-edge band to the neighbour cell (%s)',
        (gridType) => {
            const cells = new Uint16Array(256);

            cells[0] = DEFAULT_ART.floor;
            cells[1] = FLOOR_MATERIALS.find(
                (m) => m.code !== DEFAULT_ART.floor && !m.animation
            )!.code;

            const scene = {
                ...emptyScene(),
                floors: encodeFloors({ '0:0': cells }),
            };

            const ctx = context() as ReturnType<typeof context> & {
                globalAlpha: number;
            };

            ctx.globalAlpha = 1;

            let clipped = false;

            const unclippedBands: number[] = [];

            let bands = 0;

            ctx.clip.mockImplementation(() => {
                clipped = true;
            });
            ctx.restore.mockImplementation(() => {
                clipped = false;
                ctx.globalAlpha = 1;
            });
            ctx.fill.mockImplementation(() => {
                if (ctx.globalAlpha >= 0.5) return;

                bands++;

                if (!clipped) unclippedBands.push(1);
            });

            paintScene(ctx as unknown as ArtCtx, {
                scene,
                map: { cols: 4, rows: 4, gridType },
                cellPx: 64,
                seed: 's',
                assets,
            });

            expect(bands).toBeGreaterThanOrEqual(8);
            expect(unclippedBands).toEqual([]);
        }
    );

    it('draws blocked cells as a light hatch instead of a black square', () => {
        const scene = { ...emptyScene(), blocked: { '1:1': null } };

        const ctx = context();

        paint(ctx, scene);

        expect(ctx.clip).toHaveBeenCalled();
        expect(ctx.stroke).toHaveBeenCalledTimes(1);
    });

    it('edge noise is stable and bounded', () => {
        const n = edgeNoise('s', 3.4, 7.9);

        expect(n).toBe(edgeNoise('s', 3.4, 7.9));
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThanOrEqual(1);
    });
});
