import { describe, expect, it, vi } from 'vitest';

import type { ArtAssets, ArtCtx, PaintInput } from '../assets';
import { paintScene } from '../paint-scene';

import { emptyScene } from '@/lib/utils/battle/map-art/scene';

function context() {
    const ctx = {
        lineJoin: '',
        lineWidth: 0,
        strokeStyle: '' as unknown,
        joins: [] as string[],
        widths: [] as number[],
        save: vi.fn(),
        restore: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        closePath: vi.fn(),
        clip: vi.fn(),
        fill: vi.fn(),
        stroke: vi.fn(function (this: { lineJoin: string; lineWidth: number; joins: string[]; widths: number[] }) {
            this.joins.push(this.lineJoin);
            this.widths.push(this.lineWidth);
        }),
        arc: vi.fn(),
        fillRect: vi.fn(),
        clearRect: vi.fn(),
        drawImage: vi.fn(),
        translate: vi.fn(),
        rotate: vi.fn(),
        setTransform: vi.fn(),
        createPattern: vi.fn(() => ({ setTransform: vi.fn() })),
        createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
        createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    };

    return ctx;
}

const assets: ArtAssets = { get: () => ({}) as CanvasImageSource };

const map = { cols: 6, rows: 6, gridType: 'square' } as const;

const CELL = 64;

const t = 0.25 * CELL;

function paint(
    walls: Record<string, string>,
    extra: Partial<PaintInput> = {},
    wallThickness?: number
) {
    const ctx = context();

    const scene = emptyScene();

    if (wallThickness) scene.wallThickness = wallThickness;

    scene.walls = walls;

    paintScene(ctx as unknown as ArtCtx, { scene, map, cellPx: CELL, seed: 's', assets, ...extra });

    return ctx;
}

const L = { '1:1:e': 'stone', '1:1:s': 'stone' };

describe('paintWalls', () => {
    it('strokes the texture with round joins and never rotates', () => {
        const ctx = paint(L);

        expect(ctx.stroke).toHaveBeenCalled();
        expect(ctx.joins.every((j) => j === 'round')).toBe(true);
        expect(ctx.widths).toContain(t);
        expect(ctx.rotate).not.toHaveBeenCalled();
    });

    it('uses the scene wall thickness when set', () => {
        const ctx = paint(L, {}, 0.125);

        expect(ctx.widths).toContain(0.125 * CELL);
        expect(ctx.widths).not.toContain(t);
    });

    it('draws no square patch at a corner', () => {
        const ctx = paint(L);

        expect(ctx.fillRect.mock.calls.some(([, , w, h]) => w === 1.3 * t && h === 1.3 * t)).toBe(false);
    });

    it('draws one subpath per run', () => {
        const ctx = paint({ '1:1:e': 'stone', '1:1:s': 'stone', '1:0:s': 'stone', '0:1:e': 'stone' });

        const perPass = ctx.moveTo.mock.calls.length / ctx.stroke.mock.calls.length;

        expect(perPass).toBe(1);
        expect(ctx.closePath).toHaveBeenCalled();
    });

    it('puts a disc on a dead end but not at a door jamb', () => {
        const end = paint({ '1:1:e': 'stone' });

        expect(end.arc).toHaveBeenCalled();
        expect(end.arc.mock.calls[0][2]).toBe(t / 2);

        const door = context();

        const scene = emptyScene();

        scene.walls = { '1:1:e': 'stone' };
        scene.openings = { '1:1:e': { kind: 'door', material: 'wood' } };

        paintScene(door as unknown as ArtCtx, { scene, map, cellPx: CELL, seed: 's', assets });

        expect(door.arc).not.toHaveBeenCalled();
    });

    it('adds the bevel rims through layers and survives without createLayer', () => {
        const layer = context();

        const withLayer = paint(L, {
            createLayer: () => ({ ctx: layer as unknown as ArtCtx, canvas: {} as CanvasImageSource }),
        });

        expect(layer.drawImage.mock.calls.length).toBeGreaterThanOrEqual(4);
        expect(withLayer.drawImage.mock.calls.length).toBe(2);
        expect(() => paint(L)).not.toThrow();
    });
});

describe('paintWalls bevel with a clip', () => {
    it('widens the bevel layer past the clip so chunk borders get no seam', () => {
        const layers: [number, number][] = [];

        const layerCtx = () => context() as unknown as ArtCtx;

        paint(L, {
            clip: { x: 64, y: 64, width: 128, height: 128 },
            createLayer: (w, h) => {
                layers.push([w, h]);

                return { ctx: layerCtx(), canvas: {} as CanvasImageSource };
            },
        });

        const o = Math.max(1, 0.04 * CELL);

        expect(layers[0]).toEqual([Math.ceil(128 + 2 * o), Math.ceil(128 + 2 * o)]);
    });
});
