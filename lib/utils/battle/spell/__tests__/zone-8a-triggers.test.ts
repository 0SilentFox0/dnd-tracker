import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { opaqueZoneKey } from '@/lib/server/battles/spell/zone-key';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { fireZoneTrigger } from '@/lib/utils/battle/spell/zones/fire';
import { spellZoneHazard } from '@/lib/utils/battle/spell/zones/hazard';
import {
    shiftZone,
    zoneCasterTurnStart,
    zoneTurnEnd,
} from '@/lib/utils/battle/spell/zones/schedule';
import {
    zoneMove,
    zoneTurnStart,
} from '@/lib/utils/battle/spell/zones/triggers';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { SpellZone } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridPoint,
    SpellZoneRuntime,
} from '@/types/battle/grid';

const blank: BattleMapConfig = {
    cols: 20,
    rows: 20,
    background: null,
    opacity: 0.3,
};

const mageAt = (position: GridPoint): BattleParticipant => {
    const base = createMockParticipant();

    return {
        ...base,
        basicInfo: { ...base.basicInfo, id: 'mage' },
        battleData: { ...base.battleData, position },
    };
};

const foeAt = (position: GridPoint, id = 'foe'): BattleParticipant => {
    const base = createMockParticipant();

    return {
        ...base,
        basicInfo: { ...base.basicInfo, id, side: ParticipantSide.ENEMY },
        battleData: { ...base.battleData, position },
        combatStats: { ...base.combatStats, currentHp: 50, maxHp: 50 },
    };
};

const hp = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id)?.combatStats.currentHp;

const spell = (zone: SpellZone): CastableSpell => ({
    id: 'z',
    name: 'Zone',
    level: 3,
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

const square = (x0: number, y0: number, n: number) =>
    Array.from(
        { length: n * n },
        (_, i) => `${x0 + (i % n)}:${y0 + Math.floor(i / n)}`
    );

const cast = (zone: SpellZone, centre = { x: 4, y: 4 }, n = 3) =>
    spellZoneHazard({
        zoneKey: opaqueZoneKey,
        map: blank,
        spell: spell(zone),
        cells: square(centre.x - 1, centre.y - 1, n),
        round: 1,
        casterId: 'mage',
        caster: mageAt({ x: 0, y: 0 }),
        dc: 12,
        centre,
    }) as BattleMapConfig;

const hit = (n: number, damageType = 'fire') => ({
    effects: [{ kind: 'dealDamage' as const, amount: n, damageType }],
});

const env = { rules: DEFAULT_RULES, rng: () => 0.5 };

describe('onTurnEnd', () => {
    it('fires once for the occupant at turn end', () => {
        const map = cast({ rounds: 5, onTurnEnd: hit(4) });

        const out = zoneTurnEnd({
            map,
            participants: [mageAt({ x: 0, y: 0 }), foeAt({ x: 4, y: 4 })],
            actorId: 'foe',
            round: 1,
            ...env,
        });

        expect(hp(out.participants, 'foe')).toBe(46);

        const again = zoneTurnEnd({
            map: out.map,
            participants: out.participants,
            actorId: 'foe',
            round: 1,
            ...env,
        });

        expect(hp(again.participants, 'foe')).toBe(46);
    });

    it('enter then end of the same turn costs one trigger, the next round another', () => {
        const map = cast({ rounds: 5, onEnter: hit(4), onTurnEnd: hit(4) });

        const id = Object.keys(map.spellZones ?? {})[0];

        const ps = [mageAt({ x: 0, y: 0 }), foeAt({ x: 4, y: 4 })];

        const entered = fireZoneTrigger(
            ps,
            id,
            map.spellZones?.[id].triggers.onEnter,
            'onEnter',
            'foe',
            { ...env, round: 1, map }
        );

        const ended = zoneTurnEnd({
            map,
            participants: entered.participants,
            actorId: 'foe',
            round: 1,
            ...env,
        });

        expect(hp(ended.participants, 'foe')).toBe(46);

        const next = zoneTurnEnd({
            map,
            participants: ended.participants,
            actorId: 'foe',
            round: 2,
            ...env,
        });

        expect(hp(next.participants, 'foe')).toBe(42);
    });

    it('does nothing outside the zone or for a classic zone', () => {
        const map = cast({ rounds: 5, onTurnEnd: hit(4) });

        const out = zoneTurnEnd({
            map,
            participants: [mageAt({ x: 0, y: 0 }), foeAt({ x: 12, y: 12 })],
            actorId: 'foe',
            round: 1,
            ...env,
        });

        expect(hp(out.participants, 'foe')).toBe(50);

        const classic = zoneTurnEnd({
            map: cast({ rounds: 5, onEnter: hit(4) }),
            participants: [mageAt({ x: 0, y: 0 }), foeAt({ x: 4, y: 4 })],
            actorId: 'foe',
            round: 1,
            ...env,
        });

        expect(hp(classic.participants, 'foe')).toBe(50);
        expect(classic.messages).toEqual([]);
    });
});

describe('onRound', () => {
    const zone: SpellZone = {
        rounds: 6,
        onRound: [
            { round: 2, ...hit(2) },
            { round: 3, ...hit(5) },
        ],
    };

    const at = (round: number) =>
        zoneCasterTurnStart({
            map: cast(zone),
            participants: [mageAt({ x: 0, y: 0 }), foeAt({ x: 4, y: 4 })],
            casterId: 'mage',
            round,
            ...env,
        });

    it('fires only the entry matching round - castRound + 1', () => {
        expect(hp(at(1).participants, 'foe')).toBe(50);
        expect(hp(at(2).participants, 'foe')).toBe(48);
        expect(hp(at(3).participants, 'foe')).toBe(45);
        expect(hp(at(4).participants, 'foe')).toBe(50);
    });

    it('hits every occupant', () => {
        const out = zoneCasterTurnStart({
            map: cast(zone),
            participants: [
                mageAt({ x: 0, y: 0 }),
                foeAt({ x: 4, y: 4 }),
                foeAt({ x: 3, y: 3 }, 'foe2'),
            ],
            casterId: 'mage',
            round: 2,
            ...env,
        });

        expect(hp(out.participants, 'foe')).toBe(48);
        expect(hp(out.participants, 'foe2')).toBe(48);
    });
});

describe('onMove', () => {
    const map = cast(
        { rounds: 5, onMove: { perFeet: 5, ...hit(1) } },
        { x: 4, y: 4 },
        5
    );

    const walk = (from: GridPoint, path: GridPoint[]) => {
        const mover = foeAt(from);

        const moved = {
            ...mover,
            battleData: { ...mover.battleData, position: path.at(-1) },
        };

        return zoneMove({
            map,
            participants: [mageAt({ x: 0, y: 0 }), moved],
            moved,
            from,
            path,
            round: 1,
            ...env,
        });
    };

    it('fires once per 5 ft walked inside: 3 steps = 3 hits', () => {
        const out = walk({ x: 1, y: 4 }, [
            { x: 2, y: 4 },
            { x: 3, y: 4 },
            { x: 4, y: 4 },
            { x: 5, y: 4 },
        ]);

        expect(hp(out.participants, 'foe')).toBe(47);
    });

    it('counts only in-zone destinations on an out-and-back path', () => {
        const out = walk({ x: 2, y: 4 }, [
            { x: 3, y: 4 },
            { x: 2, y: 4 },
            { x: 3, y: 4 },
            { x: 2, y: 4 },
        ]);

        expect(hp(out.participants, 'foe')).toBe(48);
    });

    it('a flyer takes no onMove damage', () => {
        const base = foeAt({ x: 1, y: 4 });

        const mover = {
            ...base,
            battleData: { ...base.battleData, movement: { fly: 30 } },
        };

        const out = zoneMove({
            map,
            participants: [mageAt({ x: 0, y: 0 }), mover],
            moved: mover,
            from: { x: 1, y: 4 },
            path: [
                { x: 2, y: 4 },
                { x: 3, y: 4 },
                { x: 4, y: 4 },
            ],
            round: 1,
            ...env,
        });

        expect(hp(out.participants, 'foe')).toBe(50);
    });

    it('perFeet 10 halves the hits', () => {
        const slow = cast(
            { rounds: 5, onMove: { perFeet: 10, ...hit(1) } },
            { x: 4, y: 4 },
            5
        );

        const mover = foeAt({ x: 1, y: 4 });

        const path = [
            { x: 2, y: 4 },
            { x: 3, y: 4 },
            { x: 4, y: 4 },
        ];

        const out = zoneMove({
            map: slow,
            participants: [mageAt({ x: 0, y: 0 }), mover],
            moved: mover,
            from: { x: 1, y: 4 },
            path,
            round: 1,
            ...env,
        });

        expect(hp(out.participants, 'foe')).toBe(49);
    });
});

describe('Fired.map propagation', () => {
    const trap = cast({ hidden: true, consumeOnFire: true, onEnter: hit(3) });

    it('a consumeOnFire trap entered via move disappears from the map', () => {
        const mover = foeAt({ x: 1, y: 4 });

        const out = zoneMove({
            map: trap,
            participants: [mageAt({ x: 0, y: 0 }), mover],
            moved: mover,
            from: { x: 1, y: 4 },
            path: [
                { x: 2, y: 4 },
                { x: 3, y: 4 },
            ],
            round: 1,
            ...env,
        });

        expect(hp(out.participants, 'foe')).toBe(47);
        expect(out.map?.spellZones).toBeUndefined();
        expect(out.map?.terrain?.['4:4']).toBeUndefined();
    });

    it('zoneTurnStart returns the changed map', () => {
        const start = cast({
            hidden: true,
            consumeOnFire: true,
            onTurnStart: hit(3),
        });

        const out = zoneTurnStart(
            start,
            [mageAt({ x: 0, y: 0 }), foeAt({ x: 4, y: 4 })],
            'foe',
            { round: 1, ...env }
        );

        expect(out.map?.spellZones).toBeUndefined();
    });

    it('returns no map when nothing changed', () => {
        const mover = foeAt({ x: 1, y: 4 });

        const out = zoneMove({
            map: cast({ rounds: 5, onEnter: hit(3) }),
            participants: [mageAt({ x: 0, y: 0 }), mover],
            moved: mover,
            from: { x: 1, y: 4 },
            path: [{ x: 3, y: 4 }],
            round: 1,
            ...env,
        });

        expect(out.map).toBeUndefined();
    });
});

describe('drift and shiftZone', () => {
    const cloud: SpellZone = {
        rounds: 10,
        move: { feet: 10, by: 'drift' },
        onEnter: hit(6, 'poison'),
    };

    const zoneOf = (m: BattleMapConfig) => Object.values(m.spellZones ?? {})[0];

    it('drift moves the cloud 10 ft away from the caster', () => {
        const map = cast(cloud, { x: 6, y: 4 });

        const next = zoneCasterTurnStart({
            map,
            participants: [mageAt({ x: 2, y: 4 })],
            casterId: 'mage',
            round: 2,
            ...env,
        }).map as BattleMapConfig;

        expect(zoneOf(next).centre).toEqual({ x: 8, y: 4 });
        expect(next.terrain?.['8:4']?.zoneId).toBeDefined();
        expect(next.terrain?.['5:4']).toBeUndefined();
    });

    it('applies onEnter to newly covered occupants at caster turn start', () => {
        const map = cast(cloud, { x: 6, y: 4 });

        const out = zoneCasterTurnStart({
            map,
            participants: [mageAt({ x: 2, y: 4 }), foeAt({ x: 9, y: 4 })],
            casterId: 'mage',
            round: 2,
            ...env,
        });

        expect(zoneOf(out.map as BattleMapConfig).centre).toEqual({
            x: 8,
            y: 4,
        });
        expect(hp(out.participants, 'foe')).toBe(44);
    });

    it('does not drift when the caster stands at the centre', () => {
        const map = cast(cloud, { x: 6, y: 4 });

        const out = zoneCasterTurnStart({
            map,
            participants: [mageAt({ x: 6, y: 4 }), foeAt({ x: 9, y: 4 })],
            casterId: 'mage',
            round: 2,
            ...env,
        });

        expect(out.map).toBe(map);
        expect(hp(out.participants, 'foe')).toBe(50);
    });

    it('shiftZone drops off-map cells and reports covered/uncovered ids', () => {
        const map = cast(
            { rounds: 5, move: { feet: 5, by: 'action' } },
            { x: 1, y: 1 }
        );

        const id = Object.keys(map.spellZones ?? {})[0];

        const edge = shiftZone(map, id, { x: 0, y: 0 });

        expect(Object.keys(edge.map.terrain ?? {}).sort()).toEqual([
            '0:0',
            '0:1',
            '1:0',
            '1:1',
        ]);

        const shifted = shiftZone(map, id, { x: 3, y: 1 }, [
            foeAt({ x: 0, y: 0 }, 'out'),
            foeAt({ x: 4, y: 1 }, 'in'),
        ]);

        expect(shifted.covered).toEqual(['in']);
        expect(shifted.uncovered).toEqual(['out']);
        expect(shifted.map.spellZones?.[id].centre).toEqual({ x: 3, y: 1 });
    });

    it('a moving zone leaves walls and other zones intact and restores nothing but its own cells', () => {
        const map = cast(
            { rounds: 5, move: { feet: 5, by: 'action' } },
            { x: 2, y: 2 }
        );

        const id = Object.keys(map.spellZones ?? {})[0];

        const other = {
            kind: 'hazard' as const,
            zoneId: 'other',
        };

        const withObstacles: BattleMapConfig = {
            ...map,
            terrain: {
                ...map.terrain,
                '5:2': { kind: 'wall' },
                '5:3': other,
            },
            spellZones: {
                ...map.spellZones,
                other: {
                    ...(map.spellZones?.[id] as SpellZoneRuntime),
                    spellName: 'Other',
                },
            },
        };

        const moved = shiftZone(withObstacles, id, { x: 5, y: 2 });

        expect(moved.map.terrain?.['5:2']).toEqual({ kind: 'wall' });
        expect(moved.map.terrain?.['5:3']).toEqual(other);
        expect(moved.map.spellZones?.other).toBeDefined();
        expect(moved.map.terrain?.['4:2']?.zoneId).toBe(id);

        const back = shiftZone(moved.map, id, { x: 2, y: 2 });

        expect(back.map.terrain?.['5:2']).toEqual({ kind: 'wall' });
        expect(back.map.terrain?.['5:3']).toEqual(other);
        expect(back.map.spellZones?.other).toBeDefined();
        expect(back.map.terrain?.['4:2']).toBeUndefined();
    });

    it('drift over a wall keeps the wall', () => {
        const map = cast(cloud, { x: 6, y: 4 });

        const walled: BattleMapConfig = {
            ...map,
            terrain: { ...map.terrain, '8:4': { kind: 'wall' } },
        };

        const next = zoneCasterTurnStart({
            map: walled,
            participants: [mageAt({ x: 2, y: 4 })],
            casterId: 'mage',
            round: 2,
            ...env,
        }).map as BattleMapConfig;

        expect(next.terrain?.['8:4']).toEqual({ kind: 'wall' });
        expect(zoneOf(next).centre).toEqual({ x: 8, y: 4 });
    });

    it('a classic zone without offsets is unchanged by shiftZone', () => {
        const map = cast({ rounds: 5, onEnter: hit(1) });

        const id = Object.keys(map.spellZones ?? {})[0];

        expect(shiftZone(map, id, { x: 9, y: 9 }).map).toBe(map);
    });
});
