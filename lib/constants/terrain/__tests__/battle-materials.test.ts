import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { FLOOR_MATERIALS } from '@/lib/constants/map-art/materials';
import { getMaterial, TERRAIN_MATERIALS } from '@/lib/constants/terrain';
import {
    BATTLE_MATERIALS,
    LEGACY_FLOOR_TO_MATERIAL,
} from '@/lib/constants/terrain/materials/battle';

describe('battle materials', () => {
    it('maps every legacy floor code to a known material', () => {
        for (const f of FLOOR_MATERIALS) {
            const id = LEGACY_FLOOR_TO_MATERIAL[String(f.code)];

            expect(id, f.key).toBeDefined();
            expect(TERRAIN_MATERIALS[id], `${f.key} -> ${id}`).toBeDefined();
        }
    });

    it('has both looks with existing textures', () => {
        for (const m of BATTLE_MATERIALS) {
            for (const look of [m.look.color, m.look.ink]) {
                expect(fs.existsSync(path.join('public', look.texture)), look.texture).toBe(true);
            }
        }
    });

    it('carries the required mechanics', () => {
        expect(getMaterial('lava').battle?.damage?.type).toBe('fire');
        expect(getMaterial('lava').battle?.damage?.dice).toBe('2d10');
        expect(getMaterial('lava').anim).toBeDefined();
        expect(getMaterial('deep-water').battle?.blocks).toBe(true);
        expect(getMaterial('chasm').battle?.blocks).toBe(true);
        expect(getMaterial('shallow-water').battle?.difficult).toBe(true);
        for (const id of ['mud', 'snow-deep', 'rubble', 'undergrowth'])
            expect(getMaterial(id).battle?.difficult, id).toBe(true);
        expect(getMaterial('tall-grass').battle?.obscured).toBe(true);
        expect(getMaterial('pillar-rock').battle).toMatchObject({ blocks: true, blocksSight: true });
        expect(getMaterial('thick-fog').battle).toMatchObject({ obscured: true, blocksSight: true });
    });
});
