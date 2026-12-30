import { describe, expect, it } from 'vitest';

import { floodRoom } from '../../fog/reveal';
import { sightBlockingCells } from '../../vision/shadowcast';

import { ParticipantSide } from '@/lib/constants/battle';
import { opaqueZoneKey } from '@/lib/server/battles/spell/zone-key';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { ringCells } from '@/lib/utils/battle/grid/areas/ring';
import { reachable } from '@/lib/utils/battle/grid/movement/path';
import {
    coverAcBonus,
    lineOfFire,
} from '@/lib/utils/battle/grid/reach/line-of-fire';
import { spellTerrainEffects } from '@/lib/utils/battle/spell/terrain-effects';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { CreateTerrainEffect } from '@/lib/utils/spells/model/schema';

const spell = { id: 'w', name: 'W' } as unknown as CastableSpell;

const run = (effect: Partial<CreateTerrainEffect>, cells = ['5:5']) =>
    spellTerrainEffects({
        zoneKey: opaqueZoneKey,
        map: testMap(12, 12),
        effects: [
            {
                kind: 'createTerrain',
                terrain: 'wall',
                shape: 'cell',
                cells: 1,
                rounds: 10,
                ...effect,
            } as CreateTerrainEffect,
        ],
        spell,
        caster: placed('x', { at: { x: 0, y: 0 } }),
        participants: [],
        targetIds: [],
        cells,
        round: 1,
        cellFeet: 5,
    });

describe('walls 8a', () => {
    it('ring r=2 on a square grid has 16 cells', () => {
        expect(ringCells({ x: 5, y: 5 }, 2, 'square')).toHaveLength(16);
        expect(ringCells({ x: 5, y: 5 }, 0, 'square')).toHaveLength(1);
    });

    it('ring r=2 on hex has 12 cells', () => {
        expect(ringCells({ x: 5, y: 5 }, 2, 'hex')).toHaveLength(12);
    });

    it('ring wall spell builds a perimeter; dome blocks sight', () => {
        const map = run({
            shape: 'dome',
            radiusFeet: 10,
            terrain: 'difficult',
        });

        expect(Object.keys(map?.terrain ?? {})).toHaveLength(16);
        expect(sightBlockingCells(map!).size).toBe(16);
    });

    it('wall with blocksSight:false blocks movement, not sight', () => {
        const map = run({ blocksSight: false })!;

        const m = placed('m', { at: { x: 4, y: 5 } });

        expect(sightBlockingCells(map).size).toBe(0);
        expect(
            reachable(map, [m], m, 3, { rules: DEFAULT_RULES }).has('5:5')
        ).toBe(false);
        expect(map.terrain?.['5:5']?.seeThrough).toBe(true);
    });

    it('seeThrough wall does not stop the reveal flood', () => {
        const wall = { kind: 'wall' as const };

        const base = testMap(5, 1, { terrain: { '2:0': wall } });

        const clear = testMap(5, 1, {
            terrain: { '2:0': { ...wall, seeThrough: true as const } },
        });

        expect(
            floodRoom({ map: base, start: { x: 0, y: 0 } }).size
        ).toBeLessThan(floodRoom({ map: clear, start: { x: 0, y: 0 } }).size);
    });

    it('blocksFire is passable but stops ranged lines', () => {
        const map = run({ terrain: 'difficult', blocksFire: true })!;

        const a = placed('a', { at: { x: 3, y: 5 } });

        const b = placed('b', {
            side: ParticipantSide.ALLY,
            at: { x: 7, y: 5 },
        });

        expect(lineOfFire(map, [a, b], a, b).wallBlocked).toBe(true);
        expect(
            reachable(map, [a], a, 3, { rules: DEFAULT_RULES }).get('5:5')
        ).toBe(3);
    });

    it('threeQuarters cover gives +5 AC through the cell, 0 beside it', () => {
        const map = run({ terrain: 'difficult', cover: 'threeQuarters' })!;

        expect(coverAcBonus(map, [{ x: 3, y: 5 }], [{ x: 7, y: 5 }])).toBe(5);
        expect(coverAcBonus(map, [{ x: 3, y: 3 }], [{ x: 7, y: 3 }])).toBe(0);
        expect(coverAcBonus(map, [{ x: 5, y: 5 }], [{ x: 7, y: 5 }])).toBe(0);
    });
});

describe('terrain overlay on a zone', () => {
    it('keeps the zone id and difficult flag, adds cover', () => {
        const base = testMap(12, 12, {
            terrain: {
                '5:5': {
                    kind: 'hazard',
                    label: 'Z',
                    zoneId: 'z1',
                    difficult: true,
                },
            },
        });

        const map = spellTerrainEffects({
            zoneKey: opaqueZoneKey,
            map: base,
            effects: [
                {
                    kind: 'createTerrain',
                    terrain: 'difficult',
                    shape: 'cell',
                    cells: 1,
                    rounds: 10,
                    cover: 'threeQuarters',
                },
            ],
            spell,
            caster: placed('x', { at: { x: 0, y: 0 } }),
            participants: [],
            targetIds: [],
            cells: ['5:5', '6:5'],
            round: 1,
            cellFeet: 5,
        });

        expect(map?.terrain?.['5:5']).toMatchObject({
            zoneId: 'z1',
            difficult: true,
            cover: 'threeQuarters',
        });
    });
});
