import { describe, expect, it } from 'vitest';

import { pruneExpiredTerrain, removeSpellZones } from '../terrain';
import {
    applySegmentDamage,
    attackSegment,
    sliceSegments,
} from '../wall-segments';

import '@/lib/server/systems/registry';
import { opaqueZoneKey } from '@/lib/server/battles/spell/zone-key';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { reachable } from '@/lib/utils/battle/grid/movement/path';
import { spellTerrainEffects } from '@/lib/utils/battle/spell/terrain-effects';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { CreateTerrainEffect } from '@/lib/utils/spells/model/schema';
import type { WallSegment } from '@/types/battle/grid';

const spell = { id: 'w', name: 'W' } as unknown as CastableSpell;

const cast = (concentration = false) =>
    spellTerrainEffects({
        zoneKey: opaqueZoneKey,
        map: testMap(12, 12),
        effects: [
            {
                kind: 'createTerrain',
                terrain: 'wall',
                shape: 'cell',
                cells: 6,
                rounds: 10,
                segment: {
                    feet: 10,
                    ac: 12,
                    hp: { formula: '20' },
                    vulnerable: ['cold'],
                },
            } as CreateTerrainEffect,
        ],
        spell,
        caster: placed('x', { at: { x: 0, y: 0 } }),
        participants: [],
        targetIds: [],
        cells: ['2:5', '3:5', '4:5', '5:5', '6:5', '7:5'],
        round: 1,
        cellFeet: 5,
        ...(concentration && {
            concentrationOf: { casterId: 'x', castId: 'c1' },
        }),
    });

const seg = (over: Partial<WallSegment> = {}): WallSegment => ({
    ac: 10,
    hp: 20,
    maxHp: 20,
    cells: ['1:1'],
    mods: { vulnerable: ['cold'], resistant: ['fire'], immune: ['poison'] },
    ...over,
});

describe('wall segments', () => {
    it('slices a 30-ft wall at 5-ft cells into 3 segments of 2 cells', () => {
        const out = sliceSegments(
            ['a', 'b', 'c', 'd', 'e', 'f'],
            2,
            { ac: 10, hp: 5, maxHp: 5, mods: {} },
            'z'
        );

        expect(Object.keys(out)).toEqual(['z:s0', 'z:s1', 'z:s2']);
        expect(out['z:s1'].cells).toEqual(['c', 'd']);
    });

    it('cast paints segments with ids on cells', () => {
        const map = cast()!;

        const ids = Object.keys(map.wallSegments ?? {});

        expect(ids).toHaveLength(3);
        expect(map.terrain?.['2:5']?.segmentId).toBe(ids[0]);
        expect(map.wallSegments?.[ids[0]]).toMatchObject({ ac: 12, hp: 20 });
    });

    it('damage modifiers: vulnerable doubles, resistant halves, immune zero', () => {
        expect(applySegmentDamage(seg(), 6, 'cold')?.hp).toBe(8);
        expect(applySegmentDamage(seg(), 7, 'fire')?.hp).toBe(17);
        expect(applySegmentDamage(seg(), 9, 'poison')?.hp).toBe(20);
        expect(applySegmentDamage(seg({ hp: 5 }), 5, 'fire')?.hp).toBe(3);
        expect(applySegmentDamage(seg({ hp: 5 }), 5, 'acid')).toBeNull();
    });

    it('destroyed segment frees its cells so the path passes', () => {
        const map = cast()!;

        const [id] = Object.keys(map.wallSegments ?? {});

        const hero = placed('h', {
            at: { x: 1, y: 5 },
            attacks: [
                {
                    id: 'a',
                    name: 'A',
                    type: 'melee',
                    attackBonus: 50,
                    damageDice: '1d4',
                    damageType: 'cold',
                } as never,
            ],
        });

        const mover = placed('m', { at: { x: 1, y: 5 } });

        const weak = {
            ...map,
            wallSegments: {
                ...map.wallSegments,
                [id]: { ...map.wallSegments![id], hp: 1 },
            },
        };

        expect(
            reachable(weak, [mover], mover, 1, { rules: DEFAULT_RULES }).has(
                '2:5'
            )
        ).toBe(false);

        const out = attackSegment({
            map: weak,
            attacker: hero,
            attack: hero.battleData.attacks[0],
            segmentId: id,
            rng: () => 0.5,
            rules: DEFAULT_RULES,
            d20: 15,
        });

        expect(out.hit).toBe(true);
        expect(out.map.wallSegments?.[id]).toBeUndefined();
        expect(out.map.terrain?.['2:5']).toBeUndefined();
        expect(out.map.terrain?.['4:5']).toBeDefined();
        expect(
            reachable(out.map, [mover], mover, 1, { rules: DEFAULT_RULES }).has(
                '2:5'
            )
        ).toBe(true);
    });

    it('a miss leaves the segment untouched', () => {
        const map = cast()!;

        const [id] = Object.keys(map.wallSegments ?? {});

        const hero = placed('h', { at: { x: 1, y: 5 } });

        const out = attackSegment({
            map,
            attacker: hero,
            attack: { ...hero.battleData.attacks[0], attackBonus: 0 },
            segmentId: id,
            rng: () => 0.5,
            rules: DEFAULT_RULES,
            d20: 2,
        });

        expect(out.hit).toBe(false);
        expect(out.map).toBe(map);
    });

    it('removing a concentration zone drops its segments', () => {
        const map = cast(true)!;

        const out = removeSpellZones(map, ['2:5']);

        expect(out.wallSegments).toBeUndefined();
        expect(out.terrain).toBeUndefined();
    });

    it('combat end / reset pruning clears wallSegments', () => {
        const out = pruneExpiredTerrain(cast()!, Number.POSITIVE_INFINITY);

        expect(out?.wallSegments).toBeUndefined();
    });
});
