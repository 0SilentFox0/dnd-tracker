import { describe, expect, it } from 'vitest';

import { buildRiverMesh, RIVER_FS } from '../river-layer';

import { GLSL_ATLAS_WATER } from '@/lib/utils/canvas/terrain/world/glsl/atlas-glsl';
import { WORLD_FS } from '@/lib/utils/canvas/terrain/world/glsl/shaders';
import type { TerrainPath } from '@/types/maps/terrain';

const acrossAt = (data: Float32Array, x: number) => {
    let max = 0;

    for (let i = 0; i < data.length; i += 5) {
        if (Math.abs(data[i] - x) < 12) max = Math.max(max, Math.abs(data[i + 1] - 50));
    }

    return max;
};

describe('river layer', () => {
    it('shades rivers with the shared sea water function and uTime', () => {
        expect(RIVER_FS).toContain('atlasWater(');
        expect(RIVER_FS).toContain(GLSL_ATLAS_WATER);
        expect(WORLD_FS).toContain(GLSL_ATLAS_WATER);
        expect(RIVER_FS).toContain('uniform float uTime;');
        expect(RIVER_FS).toContain('uAnim');
    });

    it('fades out over open sea using the blurred land field', () => {
        expect(RIVER_FS).toContain('uniform sampler2D uFields;');
        expect(RIVER_FS).toContain('uHasFields');
    });

    it('builds a strip as wide as ws at both ends and ignores non-rivers', () => {
        const river: TerrainPath = { kind: 'river', pts: [[0, 50], [200, 50]], w: 4, ws: [2, 6] };

        const { data, count } = buildRiverMesh([river]);

        expect(count % 3).toBe(0);
        // the quad reaches 1.4x past the bank
        expect(acrossAt(data, 2) / 1.4).toBeCloseTo(1, 0);
        expect(acrossAt(data, 198) / 1.4).toBeCloseTo(3, 0);
        expect(buildRiverMesh([{ ...river, kind: 'road' }]).count).toBe(0);
    });

    it('tapers without ws as before', () => {
        const { data } = buildRiverMesh([{ kind: 'river', pts: [[0, 50], [200, 50]], w: 20 }]);

        expect(acrossAt(data, 195) / 1.4).toBeCloseTo(10, 0);
        expect(acrossAt(data, 5)).toBeLessThan(acrossAt(data, 195) / 2);
    });
});
