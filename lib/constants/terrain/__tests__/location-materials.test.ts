import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { materialsFor } from '@/lib/constants/terrain';
import { LOCATION_MATERIALS } from '@/lib/constants/terrain/materials/location';

const GROUND = [
    'cobble',
    'road-dirt',
    'plaza',
    'garden',
    'field',
    'river',
    'harbor-water',
];

function byId(id: string) {
    const m = LOCATION_MATERIALS.find((x) => x.id === id);

    if (!m) throw new Error(id);

    return m;
}

describe('location materials', () => {
    it('registers ground and water for the location mode and no roofs', () => {
        const ids = materialsFor('location').map((m) => m.id);

        for (const id of GROUND) expect(ids, id).toContain(id);

        expect(ids.filter((id) => id.startsWith('roof-'))).toEqual([]);
    });

    it('animates water materials', () => {
        expect(byId('river').anim).toBeDefined();
        expect(byId('harbor-water').anim).toBeDefined();
    });

    it('references existing textures for ground materials', () => {
        for (const id of GROUND) {
            const m = byId(id);

            for (const look of [m.look.color, m.look.ink]) {
                expect(fs.existsSync(path.join('public', look.texture)), look.texture).toBe(
                    true
                );
            }
        }
    });
});
