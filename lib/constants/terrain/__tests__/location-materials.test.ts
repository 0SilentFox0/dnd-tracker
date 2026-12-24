import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { getMaterial, materialsFor } from '@/lib/constants/terrain';
import { LOCATION_MATERIALS } from '@/lib/constants/terrain/materials/location';
import { hexToRgb } from '@/lib/utils/terrain/color';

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

/** What a tile looks like from afar: the average of the file under its wash. */
async function toneOf(id: string) {
    const { texture, palette, wash = 0 } = getMaterial(id).look.color;

    const { channels } = await sharp(path.join('public', texture)).stats();

    const over = hexToRgb(palette[0]);

    const [r, g, b] = channels.map(({ mean }, i) => mean * (1 - wash) + over[i] * wash);

    return { r, g, b, light: (r + g + b) / 3 };
}

describe('pictures of the ground materials', () => {
    it.each(['grass', 'garden'])('%s is green', async (id) => {
        const { r, g, b } = await toneOf(id);

        expect(g).toBeGreaterThan(r * 1.15);
        expect(g).toBeGreaterThan(b * 1.5);
    });

    it.each(['dirt', 'road-dirt', 'field'])('%s is brown or yellow', async (id) => {
        const { r, g, b } = await toneOf(id);

        expect(r).toBeGreaterThan(g);
        expect(g).toBeGreaterThan(b * 1.15);
    });

    it.each(['water', 'deep-water', 'river', 'harbor-water'])('%s is blue', async (id) => {
        const { r, g, b } = await toneOf(id);

        expect(b).toBeGreaterThan(g * 1.1);
        expect(g).toBeGreaterThan(r * 1.3);
    });

    it.each(['stone', 'cobble', 'plaza'])('%s is grey', async (id) => {
        const { r, b } = await toneOf(id);

        expect(Math.abs(r - b)).toBeLessThan(60);
    });

    it('deep water is darker than water', async () => {
        expect((await toneOf('deep-water')).light).toBeLessThan((await toneOf('water')).light * 0.75);
        expect((await toneOf('harbor-water')).light).toBeLessThan((await toneOf('river')).light);
    });
});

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
