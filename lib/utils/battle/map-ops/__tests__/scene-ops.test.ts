import { describe, expect, it } from 'vitest';

import { CombatStatus } from '@/lib/constants/battle';
import {
    applyBackground,
    applyMotion,
    applyTerrainCells,
    applyWeather,
    canonicalCells,
} from '@/lib/utils/battle/map-ops/scene-ops';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const map: BattleMapConfig = {
    cols: 10,
    rows: 5,
    background: 'https://x/y.png',
    opacity: 0.3,
};

const at = (x: number, y: number) =>
    ({
        id: 'p1',
        isActive: true,
        combatStats: { status: CombatStatus.ACTIVE },
        battleData: { position: { x, y } },
    }) as unknown as BattleParticipant;

describe('weather and motion', () => {
    it('sets and clears weather', () => {
        const set = applyWeather(map, 'rain');

        expect(set.weather).toBe('rain');
        expect('weather' in applyWeather(set, null)).toBe(false);
    });

    it('sets and clears motion', () => {
        const motion = { axis: 'x', speed: 1 } as never;

        const set = applyMotion(map, motion);

        expect(set.motion).toEqual(motion);
        expect('motion' in applyMotion(set, null)).toBe(false);
    });
});

describe('applyBackground', () => {
    it('resets alignment and sets the url or null', () => {
        const aligned = {
            ...map,
            backgroundCols: 3,
            backgroundRows: 4,
            gridOffset: { x: 1, y: 1 },
        };

        const out = applyBackground(aligned, null);

        expect(out.background).toBeNull();
        expect(out).not.toHaveProperty('backgroundCols');
        expect(out).not.toHaveProperty('backgroundRows');
        expect(out).not.toHaveProperty('gridOffset');
        expect(applyBackground(aligned, 'https://a/b').background).toBe(
            'https://a/b'
        );
    });

    it('another picture is not the baked one: the walls are drawn again', () => {
        const baked = {
            ...map,
            artBaked: true,
            terrainBaked: true,
            terrainAnimUrl: 'https://x/anim.png',
        } as const;

        expect(applyBackground(baked, 'https://a/b')).toEqual({ ...map, background: 'https://a/b' });
    });
});

describe('applyTerrainCells', () => {
    const occupant = [at(2, 2)];

    it('skips walls on occupied cells', () => {
        const r = applyTerrainCells(
            map,
            occupant,
            ['2:2', '3:3'],
            { kind: 'wall' },
            1
        );

        expect(r.kept).toEqual(['3:3']);
        expect(r.skipped).toEqual(['2:2']);
    });

    it('keeps hazards on occupied cells', () => {
        const r = applyTerrainCells(
            map,
            occupant,
            ['2:2'],
            { kind: 'hazard' },
            1
        );

        expect(r.kept).toEqual(['2:2']);
        expect(r.map.terrain?.['2:2']?.kind).toBe('hazard');
    });

    it('skips out-of-bounds cells', () => {
        const r = applyTerrainCells(map, [], ['99:0'], { kind: 'wall' }, 1);

        expect(r.kept).toEqual([]);
        expect(r.skipped).toEqual(['99:0']);
    });

    it('computes barrier untilRound from the current round', () => {
        const r = applyTerrainCells(
            map,
            [],
            ['1:1'],
            { kind: 'barrier', rounds: 2 },
            3
        );

        expect(r.map.terrain?.['1:1']?.untilRound).toBe(4);
    });

    it('preserves spell-zone flags on repaint', () => {
        const zoned: BattleMapConfig = {
            ...map,
            terrain: {
                '1:1': {
                    kind: 'difficult',
                    zoneId: 'z1',
                    obscured: true,
                    blocksSight: true,
                },
            },
        };

        const cell = applyTerrainCells(
            zoned,
            [],
            ['1:1'],
            { kind: 'wall' },
            1
        ).map.terrain?.['1:1'];

        expect(cell).toMatchObject({
            kind: 'wall',
            zoneId: 'z1',
            obscured: true,
            blocksSight: true,
        });
    });
});

describe('canonicalCells', () => {
    it('dedupes and normalizes keys', () => {
        expect(canonicalCells(['05:6', '5:6'])).toEqual(['5:6']);
    });
});
