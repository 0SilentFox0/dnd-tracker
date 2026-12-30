import { describe, expect, it } from 'vitest';

import { lightAt, type LightEmitter } from '../light';

import { opaqueZoneKey } from '@/lib/server/battles/spell/zone-key';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { diffTerrain } from '@/lib/utils/battle/grid/obstacles/terrain';
import { spellZoneHazard } from '@/lib/utils/battle/spell/zones/hazard';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { SpellZone } from '@/lib/utils/spells/model/schema';
import type { BattleMapConfig } from '@/types/battle/grid';

const torch: LightEmitter = { cells: [{ x: 2, y: 2 }], bright: 20, dim: 20 };

describe('lightAt', () => {
    it('defaults to bright ambient', () => {
        expect(lightAt(testMap(), [], '3:3', 5)).toEqual({
            level: 'bright',
            magical: false,
        });
    });

    it('uses ambient light', () => {
        const map = testMap(10, 10, { ambientLight: 'darkness' });

        expect(lightAt(map, [], '3:3', 5)).toEqual({
            level: 'darkness',
            magical: false,
        });
    });

    it('lights an emitter radius bright then dim', () => {
        const map = testMap(20, 20, { ambientLight: 'darkness' });

        expect(lightAt(map, [torch], '6:2', 5).level).toBe('bright');
        expect(lightAt(map, [torch], '8:2', 5).level).toBe('dim');
        expect(lightAt(map, [torch], '12:2', 5).level).toBe('darkness');
    });

    it('scales emitter radius by cell feet', () => {
        const map = testMap(20, 20, { ambientLight: 'darkness' });

        expect(lightAt(map, [torch], '3:2', 10).level).toBe('bright');
        expect(lightAt(map, [torch], '5:2', 10).level).toBe('dim');
    });

    it('zone bright lights a dark map', () => {
        const map = testMap(10, 10, {
            ambientLight: 'darkness',
            terrain: { '1:1': { kind: 'hazard', light: 'bright' } },
        });

        expect(lightAt(map, [], '1:1', 5).level).toBe('bright');
    });

    it('magical darkness beats emitters', () => {
        const map = testMap(10, 10, {
            terrain: { '2:3': { kind: 'hazard', light: 'darkness' } },
        });

        expect(lightAt(map, [torch], '2:3', 5)).toEqual({
            level: 'darkness',
            magical: true,
        });
    });
});

describe('emitter edge cases', () => {
    it('a zero bright radius does not light its own cell bright', () => {
        const map = testMap(10, 10, { ambientLight: 'darkness' });

        const e: LightEmitter = { cells: [{ x: 2, y: 2 }], bright: 0, dim: 10 };

        expect(lightAt(map, [e], '2:2', 5).level).toBe('dim');
    });
});

describe('zone light painting', () => {
    const blank: BattleMapConfig = testMap(14, 14);

    const caster = createMockParticipant();

    const spell = (level: number, zone: SpellZone): CastableSpell => ({
        id: `s${level}`,
        name: `S${level}`,
        level,
        groupId: null,
        definition: {
            dice: 0,
            cost: 'action',
            targeting: {
                kind: 'template',
                shape: 'circle',
                size: 20,
                side: 'enemy',
                maxTargets: 20,
                zone,
            },
            resolution: { kind: 'auto' },
            effects: [],
            raceModifiers: [],
        },
    });

    const cast = (
        map: BattleMapConfig,
        level: number,
        light: 'bright' | 'darkness'
    ) =>
        spellZoneHazard({
            zoneKey: opaqueZoneKey,
            map,
            spell: spell(level, { light, rounds: 10 }),
            cells: ['3:3', '4:3'],
            round: 1,
            caster,
        }) ?? map;

    it('writes light and tier on painted cells', () => {
        const map = cast(blank, 2, 'darkness');

        expect(map.terrain?.['3:3']).toMatchObject({
            light: 'darkness',
            lightTier: 2,
        });
    });

    it('higher-level bright dispels darkness in the overlap', () => {
        const map = cast(cast(blank, 2, 'darkness'), 3, 'bright');

        expect(map.terrain?.['3:3']?.light).toBe('bright');
    });

    it('lower-level bright does not dispel darkness', () => {
        const map = cast(cast(blank, 2, 'darkness'), 0, 'bright');

        expect(map.terrain?.['3:3']?.light).toBe('darkness');
    });

    it('tier is the cast slot level when upcast', () => {
        const map =
            spellZoneHazard({
                zoneKey: opaqueZoneKey,
                map: blank,
                spell: spell(2, { light: 'darkness', rounds: 10 }),
                cells: ['3:3'],
                round: 1,
                caster,
                castLevel: 4,
            }) ?? blank;

        expect(map.terrain?.['3:3']?.lightTier).toBe(4);
        expect(cast(map, 3, 'bright').terrain?.['3:3']?.light).toBe('darkness');
    });

    it('terrain diff carries light and tier', () => {
        const after = cast(blank, 2, 'darkness');

        const diff = diffTerrain(blank.terrain, after.terrain);

        expect(diff?.set?.[0].cell).toMatchObject({
            light: 'darkness',
            lightTier: 2,
        });
    });

    it('diff detects a light-only change', () => {
        const a = cast(blank, 2, 'darkness');

        const b = cast(a, 3, 'bright');

        expect(diffTerrain(a.terrain, b.terrain)?.set).toBeDefined();
    });
});
