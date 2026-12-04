import { describe, expect, it } from 'vitest';

import {
    addRoundTrigger,
    asTrigger,
    DEFAULT_BARRIER,
    DEFAULT_MOVE,
    DEFAULT_SEGMENT,
    patchTerrain,
    setBarrierWho,
    setSegmentTypes,
    setTerrainCover,
    setZoneBarrier,
    setZoneExpires,
    setZoneLight,
    setZoneMove,
    zoneLight,
    type ZoneMoveTrigger,
} from '../zone-fields';

import { newSpellOnlyEffect } from '@/lib/utils/spells/editor/spell-only';
import {
    type SpellEffect,
    SpellEffectSchema,
    type SpellZone,
    SpellZoneSchema,
} from '@/lib/utils/spells/model/schema';

const roundTrip = <T>(schema: { parse: (v: unknown) => T }, v: T): T =>
    schema.parse(JSON.parse(JSON.stringify(v)));

describe('zone editor model round-trip', () => {
    it('zone with every p8a field survives form -> JSON -> form', () => {
        let zone: SpellZone = { rounds: 3 };

        zone = setZoneExpires(zone, false);
        zone = setZoneMove(zone, DEFAULT_MOVE);
        zone = { ...zone, hidden: true, consumeOnFire: true, suppress: 'magic' };
        zone = {
            ...zone,
            onTurnEnd: { effects: [] },
            onRound: addRoundTrigger(undefined),
            onMove: asTrigger<ZoneMoveTrigger>({ effects: [] }, { perFeet: 5 }),
        };

        expect(zone.rounds).toBeUndefined();
        expect(roundTrip(SpellZoneSchema, zone)).toEqual(zone);
    });

    it('barrier and move are mutually exclusive in the model', () => {
        const withMove = setZoneMove({}, DEFAULT_MOVE);

        const withBarrier = setZoneBarrier(withMove, DEFAULT_BARRIER);

        expect(withBarrier.move).toBeUndefined();
        expect(roundTrip(SpellZoneSchema, withBarrier)).toEqual(withBarrier);
        expect(setZoneMove(withBarrier, DEFAULT_MOVE).barrier).toBeUndefined();
    });

    it('barrier who: tags round-trips', () => {
        const barrier = setBarrierWho(DEFAULT_BARRIER, 'tags', ['fiend', 'undead']);

        const zone = setZoneBarrier({}, barrier);

        expect(roundTrip(SpellZoneSchema, zone)).toEqual(zone);
    });

    it('onRound is capped at 10 entries', () => {
        let list: SpellZone['onRound'];

        for (let i = 0; i < 12; i++) list = addRoundTrigger(list);

        expect(list).toHaveLength(10);
    });

    it('asTrigger drops the entry when switched off', () => {
        expect(asTrigger<ZoneMoveTrigger>(undefined, { perFeet: 5 })).toBeUndefined();
    });

    it('createTerrain with sight/fire/cover/segment round-trips', () => {
        let t = newSpellOnlyEffect('createTerrain') as Extract<
            SpellEffect,
            { kind: 'createTerrain' }
        >;

        t = patchTerrain(t, {
            terrain: 'wall',
            shape: 'ring',
            radiusFeet: 20,
            blocksSight: false,
            blocksFire: true,
            segment: setSegmentTypes(
                { ...DEFAULT_SEGMENT, hp: { formula: '5 * slotLevel' } },
                'vulnerable',
                ['fire']
            ),
        });
        t = setTerrainCover(t, 'half');

        expect(roundTrip(SpellEffectSchema, t)).toEqual(t);
        expect(setTerrainCover(t, 'none').cover).toBeUndefined();
        expect(setSegmentTypes(t.segment!, 'vulnerable', []).vulnerable).toBeUndefined();
    });
});

describe('zone light field', () => {
    it('sets and clears light, round-trips through the schema', () => {
        const lit = setZoneLight({ rounds: 5 }, 'darkness');

        expect(zoneLight(lit)).toBe('darkness');
        expect(roundTrip(SpellZoneSchema, lit)).toEqual(lit);
        expect(setZoneLight(lit, 'none').light).toBeUndefined();
        expect(zoneLight({})).toBe('none');
    });

    it('accepts a zone with only light', () => {
        expect(SpellZoneSchema.safeParse({ light: 'bright' }).success).toBe(true);
    });
});
