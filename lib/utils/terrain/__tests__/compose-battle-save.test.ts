import { describe, expect, it } from 'vitest';

import type { BattleMapSaveInput } from '@/lib/schemas/battle-maps';
import { buildBattleTerrainSave } from '@/lib/utils/terrain/compose-battle-save';
import { createMaskSet } from '@/lib/utils/terrain/mask/layers';
import { emptyScene } from '@/lib/utils/terrain/scene';

describe('buildBattleTerrainSave', () => {
    it('drops the old image grid offset and spans the bake exactly over the grid', () => {
        const scene = emptyScene('battle', { w: 32, h: 32 }, 'color', 1, 'grass');

        const save = {
            name: 'M',
            expectedVersion: 1,
            walls: [],
            bars: [],
            map: {
                cols: 2,
                rows: 2,
                background: 'https://cdn/photo.webp',
                gridOffset: { x: 0.3, y: 0.2 },
                backgroundCols: 7.5,
                backgroundRows: 4.5,
                opacity: 1,
            },
        } as unknown as BattleMapSaveInput;

        const { map } = buildBattleTerrainSave({ save, scene, masks: createMaskSet(32, 32, 1) });

        expect(map.gridOffset).toBeUndefined();
        expect(map.backgroundCols).toBe(2);
        expect(map.backgroundRows).toBe(2);
    });
});
