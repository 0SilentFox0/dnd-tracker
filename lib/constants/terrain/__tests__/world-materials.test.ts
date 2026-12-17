import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { materialsFor } from '@/lib/constants/terrain';
import { WORLD_MATERIALS } from '@/lib/constants/terrain/materials/world';

const REQUIRED = [
    'ocean', 'sea-shallow', 'lake', 'land', 'grass', 'forest-floor', 'desert',
    'savanna', 'tundra', 'snow', 'swamp', 'jungle', 'volcanic', 'mountain-rock',
];

describe('world materials', () => {
    const world = materialsFor('world');

    it('all required materials are available in world mode', () => {
        const ids = world.map((m) => m.id);

        for (const id of REQUIRED) expect(ids).toContain(id);
    });

    it('has both looks with existing textures', () => {
        for (const m of WORLD_MATERIALS) {
            for (const look of [m.look.color, m.look.ink]) {
                expect(fs.existsSync(path.join('public', look.texture))).toBe(true);
            }
        }
    });

    it('ocean and lake are animated coasts', () => {
        for (const id of ['ocean', 'lake']) {
            const m = WORLD_MATERIALS.find((x) => x.id === id);

            if (!m) throw new Error(id);

            expect(m.anim).toBeDefined();
            expect(m.look.color.edge).toBe('coast');
        }
    });
});
