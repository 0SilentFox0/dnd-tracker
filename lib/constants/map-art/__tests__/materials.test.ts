import { describe, expect, it } from 'vitest';

import { EMISSIVE_FLOOR_CODES } from '../emissive-floors';
import {
    DEFAULT_ART,
    FLOOR_MATERIALS,
    floorMaterial,
    isFloorCode,
    OPENING_MATERIALS,
    WALL_MATERIALS,
} from '../materials';

import { TILE_CATALOG } from '@/lib/constants/tilesets/catalog';
import enMaps from '@/messages/en/maps.json';
import ukMaps from '@/messages/uk/maps.json';

describe('map art materials', () => {
    it('covers 133 ground and 21 wallfill tiles with unique catalog codes', () => {
        const layer = (code: number) =>
            TILE_CATALOG.find((t) => t.id === code)?.layer;

        const codes = FLOOR_MATERIALS.map((m) => m.code);

        expect(new Set(codes).size).toBe(codes.length);
        expect(codes.filter((c) => layer(c) === 'ground')).toHaveLength(133);
        expect(codes.filter((c) => layer(c) === 'wallfill')).toHaveLength(21);
    });

    it('uses battle-tiles or ambientCG textures', () => {
        for (const m of FLOOR_MATERIALS)
            expect(m.texture).toMatch(
                /^\/assets\/(battle-tiles|textures)\//
            );
    });

    it('doors have no sprite, other openings use edge art', () => {
        for (const o of OPENING_MATERIALS) {
            if (o.kind === 'door') expect(o.sprite).toBeNull();
            else expect(o.sprite).toContain('/edges/');
        }
    });

    it('resolves floor codes', () => {
        expect(isFloorCode(DEFAULT_ART.floor)).toBe(true);
        expect(floorMaterial(DEFAULT_ART.floor)?.key).toBe('stone-floor');
        expect(isFloorCode(105)).toBe(false);
    });

    it('emissive floor codes match the animated materials that have an emission map', () => {
        const animated = FLOOR_MATERIALS.filter((m) => m.animation?.emission).map(
            (m) => m.code
        );

        expect([...EMISSIVE_FLOOR_CODES].sort()).toEqual(animated.sort());
    });

    it('animates lava and water floors without an emission map', () => {
        const animatedKeys = (prefix: string) =>
            FLOOR_MATERIALS.filter(
                (m) => m.key.startsWith(prefix) && m.animation
            );

        expect(animatedKeys('lava-')).toHaveLength(3);
        expect(animatedKeys('water-shallow-')).toHaveLength(3);
        expect(animatedKeys('water-deep-')).toHaveLength(3);

        const speed = (key: string) =>
            FLOOR_MATERIALS.find((m) => m.key === key)!.animation!;

        expect(speed('lava-1').emission).toBeUndefined();
        expect(speed('water-deep-1').speed).toBeLessThan(speed('water-shallow-1').speed);
        expect(speed('water-shallow-1').speed).toBeLessThan(speed('lava-1').speed);
        expect(FLOOR_MATERIALS.find((m) => m.key === 'ice-1')!.animation).toBeUndefined();
    });

    it('every wall material has uk and en labels', () => {
        for (const { id } of WALL_MATERIALS) {
            const key = id as keyof typeof enMaps.editor.art.wallMaterial;

            expect(enMaps.editor.art.wallMaterial[key]).toBeTruthy();
            expect(ukMaps.editor.art.wallMaterial[key]).toBeTruthy();
        }
    });
});
