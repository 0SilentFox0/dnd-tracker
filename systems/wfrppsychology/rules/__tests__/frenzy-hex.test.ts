import { describe, expect, it } from 'vitest';

import { caster } from '@/systems/wfrp/rules/magic/__tests__/fixtures';
import {
    frenzyMoveAllowed,
    nearestFoes,
} from '@/systems/wfrppsychology/rules/frenzy';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const square = { cols: 60, rows: 60 } as unknown as BattleMapConfig;

const hex = { ...square, gridType: 'hex' } as BattleMapConfig;

const placed = (id: string, side: 'ally' | 'enemy', x: number, y: number) => {
    const p = caster();

    return {
        ...p,
        basicInfo: { ...p.basicInfo, id, side },
        battleData: { ...p.battleData, position: { x, y } },
    } as BattleParticipant;
};

describe('frenzy on a hex grid', () => {
    it('frenzy nearest foes tie on hex distance', () => {
        const me = placed('me', 'ally', 0, 0);

        const diag = placed('diag', 'enemy', 2, 2);

        const row = placed('row', 'enemy', 3, 0);

        const ps = [me, diag, row];

        const ids = (map: BattleMapConfig) =>
            nearestFoes(ps, me, map)
                .map((p) => p.basicInfo.id)
                .sort();

        expect(ids(square)).toEqual(['diag']);
        expect(ids(hex)).toEqual(['diag', 'row']);
    });

    it('a frenzied move is judged on hex distance', () => {
        const me = placed('me', 'ally', 3, 3);

        const foe = placed('foe', 'enemy', 6, 2);

        const moved = placed('me', 'ally', 4, 4);

        // 3 -> 2 cells on a square grid, 3 -> 3 on a hex grid
        expect(
            frenzyMoveAllowed([me, foe], moved, { x: 3, y: 3 }, square)
        ).toBe(true);
        expect(frenzyMoveAllowed([me, foe], moved, { x: 3, y: 3 }, hex)).toBe(
            false
        );
    });
});
