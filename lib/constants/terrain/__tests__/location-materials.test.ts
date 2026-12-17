import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { materialsFor } from '@/lib/constants/terrain';
import {
    LOCATION_MATERIALS,
    ROOF_IDS,
} from '@/lib/constants/terrain/materials/location';

const GROUND = [
    'cobble',
    'road-dirt',
    'plaza',
    'garden',
    'field',
    'river',
    'harbor-water',
];

function lightness(hex: string): number {
    const n = parseInt(hex.slice(1), 16);

    return (((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255)) / 3;
}

function byId(id: string) {
    const m = LOCATION_MATERIALS.find((x) => x.id === id);

    if (!m) throw new Error(id);

    return m;
}

describe('location materials', () => {
    const ids = materialsFor('location', { includeRoofs: true }).map((m) => m.id);

    it('registers ground, water and all roofs for the location mode', () => {
        for (const id of [...GROUND, ...ROOF_IDS]) {
            expect(ids, id).toContain(id);
        }

        expect(ROOF_IDS).toHaveLength(7);
    });

    it('keeps roofs out of the paintable palette', () => {
        const paintable = materialsFor('location').map((m) => m.id);

        for (const id of ROOF_IDS) expect(paintable, id).not.toContain(id);

        for (const id of GROUND) expect(paintable, id).toContain(id);
    });

    it('animates water materials', () => {
        expect(byId('river').anim).toBeDefined();
        expect(byId('harbor-water').anim).toBeDefined();
    });

    it('gives every roof an ink look with a light parchment palette and a roof texture', () => {
        for (const id of ROOF_IDS) {
            const m = byId(id);

            expect(m.look.ink.texture).toBe(
                `/assets/terrain/textures/${id}.webp`
            );
            expect(m.look.ink.palette.slice(0, 2).every((c) => lightness(c) > 190)).toBe(
                true
            );
            expect(m.look.color.palette).not.toEqual(m.look.ink.palette);
        }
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
