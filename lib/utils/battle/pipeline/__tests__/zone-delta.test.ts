import { describe, expect, it } from 'vitest';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { applyBattleDelta } from '@/lib/utils/battle/client/apply-delta';
import { diffRecord } from '@/lib/utils/battle/grid/diff/record-diff';
import { buildClientDelta } from '@/lib/utils/battle/pipeline/client-delta';
import { movableZonesOf } from '@/lib/utils/battle/spell/zones/movable-zones';
import type { BattleSceneState } from '@/lib/utils/battle/store';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleScene } from '@/types/api';
import type {
    BattleMapConfig,
    SpellSensor,
    SpellZoneRuntime,
    WallSegment,
} from '@/types/battle/grid';

const scene: BattleSceneState = {
    id: 'b1',
    campaignId: 'c1',
    status: 'active',
    round: 2,
    turnIndex: 0,
    version: 7,
    eventSeq: 10,
    pendingChoice: null,
    startedAt: new Date('2026-01-01'),
    completedAt: null,
};

const meta = {
    name: 'B',
    description: null,
    setup: [],
    friendlyFire: false,
    rules: DEFAULT_RULES,
    critChoiceByDm: false,
    map: null,
    createdAt: new Date(),
};

const base: BattleMapConfig = {
    cols: 12,
    rows: 12,
    background: 'bg.png',
    opacity: 0.4,
};

const zone: SpellZoneRuntime = {
    casterId: 'hero',
    spellId: 's1',
    spellName: 'Moonbeam',
    side: 'enemies',
    centre: { x: 3, y: 3 },
    triggers: {},
    move: { feet: 60, by: 'action' },
};

const seg: WallSegment = {
    ac: 10,
    hp: 30,
    maxHp: 30,
    cells: ['3:3'],
    mods: {},
};

const hero = createMockParticipant();

function roundTrip(before: BattleMapConfig, after: BattleMapConfig) {
    const delta = buildClientDelta({
        before: {
            scene,
            meta: { ...meta, map: before },
            participants: [hero],
            pending: [],
        },
        after: { ...scene, version: 8 },
        participants: [hero],
        pending: [],
        stored: [],
        fullIds: [],
        log: [],
        map: after,
    });

    const cached = {
        id: 'b1',
        campaignId: 'c1',
        name: 'B',
        status: 'active',
        participants: [],
        currentRound: 2,
        currentTurnIndex: 0,
        initiativeOrder: [hero],
        pendingSummons: [],
        rules: DEFAULT_RULES,
        battleLog: [],
        createdAt: 'x',
        version: 7,
        map: before,
    } as unknown as BattleScene;

    return { delta, next: applyBattleDelta(cached, delta) as BattleScene };
}

const eye: SpellSensor = {
    casterId: 'hero',
    spellId: 'eye',
    spellName: 'Arcane Eye',
    kind: 'sight',
    anchor: { cell: { x: 4, y: 4 } },
    radius: 6,
    untilRound: 9,
    eye: true,
};

describe('spellZones and wallSegments in client deltas', () => {
    it('a placed sensor ships as a sensors diff, not a full map', () => {
        const { delta, next } = roundTrip(base, {
            ...base,
            sensors: { 'c#sensor0': eye },
        });

        expect(delta.scene).not.toHaveProperty('map');
        expect(delta.scene.sensors).toEqual({ set: { 'c#sensor0': eye } });
        expect(next.map?.sensors).toEqual({ 'c#sensor0': eye });
    });

    it('an emptied sensors key (absent after) removes the sensor on the client', () => {
        const { delta, next } = roundTrip(
            { ...base, sensors: { 'c#sensor0': eye } },
            base
        );

        expect(delta.scene.sensors).toEqual({ removed: ['c#sensor0'] });
        expect(next.map?.sensors).toBeUndefined();
    });

    it('a cast zone reaches the client without a full map', () => {
        const after = {
            ...base,
            terrain: { '3:3': { kind: 'hazard' as const, zoneId: 'z1' } },
            spellZones: { z1: zone },
        };

        const { delta, next } = roundTrip(base, after);

        expect(delta.scene).not.toHaveProperty('map');
        expect(delta.scene.spellZones).toEqual({ set: { z1: zone } });
        expect(movableZonesOf(next.map, 'hero', 'action')).toHaveLength(1);
    });

    it('a moved zone updates its centre only', () => {
        const before = {
            ...base,
            terrain: { '3:3': { kind: 'hazard' as const, zoneId: 'z1' } },
            spellZones: { z1: zone },
        };

        const moved = {
            ...before,
            terrain: { '5:5': { kind: 'hazard' as const, zoneId: 'z1' } },
            spellZones: { z1: { ...zone, centre: { x: 5, y: 5 } } },
        };

        const { delta, next } = roundTrip(before, moved);

        expect(delta.scene).not.toHaveProperty('map');
        expect(next.map?.spellZones?.z1.centre).toEqual({ x: 5, y: 5 });
        expect(Object.keys(next.map?.terrain ?? {})).toEqual(['5:5']);
    });

    it('a consumed zone is removed on the client', () => {
        const before = {
            ...base,
            terrain: { '3:3': { kind: 'hazard' as const, zoneId: 'z1' } },
            spellZones: { z1: zone },
        };

        const { delta, next } = roundTrip(before, base);

        expect(delta.scene.spellZones).toEqual({ removed: ['z1'] });
        expect(next.map?.spellZones).toBeUndefined();
    });

    it('a segment hit ships only the changed segment', () => {
        const before = {
            ...base,
            terrain: {
                '3:3': { kind: 'wall' as const, segmentId: 'w:s0' },
                '4:3': { kind: 'wall' as const, segmentId: 'w:s1' },
            },
            wallSegments: {
                'w:s0': seg,
                'w:s1': { ...seg, cells: ['4:3'] },
            },
        };

        const hit = {
            ...before,
            wallSegments: {
                ...before.wallSegments,
                'w:s0': { ...seg, hp: 10 },
            },
        };

        const { delta, next } = roundTrip(before, hit);

        expect(delta.scene).not.toHaveProperty('map');
        expect(Object.keys(delta.scene.wallSegments?.set ?? {})).toEqual([
            'w:s0',
        ]);
        expect(next.map?.wallSegments?.['w:s0'].hp).toBe(10);
        expect(next.map?.wallSegments?.['w:s1'].hp).toBe(30);
    });

    it('a destroyed segment is a removed id', () => {
        const before = {
            ...base,
            terrain: { '3:3': { kind: 'wall' as const, segmentId: 'w:s0' } },
            wallSegments: { 'w:s0': seg },
        };

        const { delta, next } = roundTrip(before, base);

        expect(delta.scene.wallSegments).toEqual({ removed: ['w:s0'] });
        expect(next.map?.wallSegments).toBeUndefined();
    });

    it('diffRecord is null for equal records', () => {
        expect(diffRecord({ a: seg }, { a: { ...seg } })).toBeNull();
    });
});
