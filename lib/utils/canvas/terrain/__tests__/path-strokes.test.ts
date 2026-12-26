import { describe, expect, it } from 'vitest';

import { buildPathMesh, PATH_STRIDE, pathColors } from '@/lib/utils/canvas/terrain/path-strokes';
import { buildRoadMesh } from '@/lib/utils/canvas/terrain/world/roads';
import type { TerrainPath } from '@/types/maps/terrain';

const road: TerrainPath = { kind: 'road', pts: [[0, 0], [50, 10], [100, 0]], w: 8 };

describe('buildPathMesh', () => {
    it('emits triangles for roads', () => {
        const { data, count } = buildPathMesh([road], 'color');

        expect(count).toBeGreaterThan(0);
        expect(count % 3).toBe(0);
        expect(data.length).toBe(count * PATH_STRIDE);
    });

    it('skips rivers, degenerate and zero-width paths', () => {
        const mesh = buildPathMesh(
            [
                { kind: 'river', pts: [[0, 0], [10, 10]], w: 5 },
                { kind: 'road', pts: [[0, 0]], w: 5 },
                { kind: 'road', pts: [[0, 0], [10, 0]], w: 0 },
            ],
            'color'
        );

        expect(mesh.count).toBe(0);
    });

    it('differs between color and ink looks', () => {
        expect(pathColors(road, 'color')).not.toEqual(pathColors(road, 'ink'));
    });

    it('uses the material palette when set', () => {
        const colors = pathColors({ ...road, material: 'stone' }, 'color');

        expect(colors).not.toEqual(pathColors(road, 'color'));
    });
});

describe('world path mesh', () => {
    it('handles rivers with more vertices than the call stack allows to spread', () => {
        const pts = Array.from({ length: 20_000 }, (_, i) => [i, (i % 7) * 3] as [number, number]);

        const { count } = buildPathMesh([{ kind: 'river', pts, w: 6 }], 'color', { world: true, unit: 1 });

        expect(count).toBeGreaterThan(0);
    });

    const river: TerrainPath = { kind: 'river', pts: [[0, 50], [200, 50]], w: 20 };

    const halfWidthNear = (data: Float32Array, x: number) => {
        let max = 0;

        for (let i = 0; i < data.length; i += PATH_STRIDE) {
            if (Math.abs(data[i] - x) < 12) max = Math.max(max, Math.abs(data[i + 1] - 50));
        }

        return max;
    };

    it('draws rivers tapered from 35 % at the source to full width at the mouth', () => {
        const { data } = buildPathMesh([river], 'color', { world: true, unit: 0 });

        expect(halfWidthNear(data, 5)).toBeCloseTo(3.5 + 0.35 * 5 * 0.5 * 0, 0);
        expect(halfWidthNear(data, 195)).toBeGreaterThan(halfWidthNear(data, 5) * 2);
        expect(halfWidthNear(data, 195)).toBeCloseTo(10, 0);
    });

    it('still skips rivers outside world scenes', () => {
        expect(buildPathMesh([river], 'color').count).toBe(0);
    });

    const line = (style?: 'tract' | 'trail'): TerrainPath => ({ kind: 'road', pts: [[0, 0], [300, 0]], w: 10, style });

    it('leaves the colour tract to the textured road pass', () => {
        expect(buildPathMesh([line()], 'color', { world: true, unit: 1 }).count).toBe(0);
    });

    it('draws ink tracts as bank lines with paper fill', () => {
        expect(buildPathMesh([line('tract')], 'ink', { world: true, unit: 1 }).count).toBeGreaterThan(0);
    });

    it('uses per-vertex widths ws, and skips rivers when the water layer draws them', () => {
        const wide: TerrainPath = { ...river, ws: [2, 6] };

        const { data } = buildPathMesh([wide], 'color', { world: true, unit: 0 });

        expect(halfWidthNear(data, 5)).toBeCloseTo(1, 0);
        expect(halfWidthNear(data, 195)).toBeCloseTo(3, 0);
        expect(buildPathMesh([wide], 'color', { world: true, unit: 0, rivers: false }).count).toBe(0);
    });

    it('draws trails as dashes (about 2.5 widths long, 1.5 apart) with a halo in colour', () => {
        const color = buildPathMesh([line('trail')], 'color', { world: true, unit: 1 });

        const ink = buildPathMesh([line('trail')], 'ink', { world: true, unit: 1 });

        // ~8 dashes of 6 vertices (segment joins may split some); colour adds a halo per dash
        expect(ink.count).toBeGreaterThanOrEqual(7 * 6);
        expect(color.count).toBe(ink.count * 2);
    });

    it('terminates on a trail whose dash boundary falls on a float rounding edge', () => {
        const swatch: TerrainPath = {
            kind: 'road',
            pts: [[38.4, 192], [115.2, 238.08], [192, 192], [268.8, 145.92], [345.6, 192]],
            w: 13.440000000000001,
            style: 'trail',
        };

        const mesh = buildPathMesh([swatch], 'color', { world: true, unit: 1 });

        expect(mesh.count).toBeGreaterThan(0);
        expect(mesh.count).toBeLessThan(10_000);
    });
});

describe('road mesh', () => {
    it('builds a shared-join strip only for tract roads', () => {
        const tract = buildRoadMesh([{ kind: 'road', pts: [[0, 0], [100, 20], [200, 0]], w: 10 }]);

        expect(tract.count).toBeGreaterThan(0);
        expect(tract.count % 3).toBe(0);
        expect(buildRoadMesh([{ kind: 'road', pts: [[0, 0], [100, 0]], w: 10, style: 'trail' }]).count).toBe(0);
        expect(buildRoadMesh([{ kind: 'river', pts: [[0, 0], [100, 0]], w: 10 }]).count).toBe(0);
    });
});
