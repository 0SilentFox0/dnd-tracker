import { describe, expect, it } from 'vitest';

import { buildPathMesh, PATH_STRIDE, pathColors } from '@/lib/utils/canvas/terrain/path-strokes';
import type { TerrainPath } from '@/types/terrain';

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
