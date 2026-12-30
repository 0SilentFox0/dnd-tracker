import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { opaqueZoneKey } from '@/lib/server/battles/spell/zone-key';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { pruneExpiredTerrain } from '@/lib/utils/battle/grid/obstacles/terrain';
import { fireTrigger } from '@/lib/utils/battle/spell/zones/fire';
import {
    spellZoneHazard,
    zoneHasRuntime,
} from '@/lib/utils/battle/spell/zones/hazard';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { SpellZone } from '@/lib/utils/spells/model/schema';
import type { BattleMapConfig } from '@/types/battle/grid';

const blank: BattleMapConfig = {
    cols: 14,
    rows: 14,
    background: null,
    opacity: 0.3,
};

const mage = createMockParticipant({
    basicInfo: { ...createMockParticipant().basicInfo, id: 'mage' },
});

const foe = (() => {
    const base = createMockParticipant();

    return {
        ...base,
        basicInfo: {
            ...base.basicInfo,
            id: 'foe',
            side: ParticipantSide.ENEMY,
        },
        battleData: { ...base.battleData, position: { x: 4, y: 4 } },
    };
})();

const spell = (zone: SpellZone): CastableSpell => ({
    id: 'trap',
    name: 'Trap',
    level: 2,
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

const square = Array.from(
    { length: 9 },
    (_, i) => `${3 + (i % 3)}:${3 + Math.floor(i / 3)}`
);

const cast = (zone: SpellZone) =>
    spellZoneHazard({
        zoneKey: opaqueZoneKey,
        map: blank,
        spell: spell(zone),
        cells: square,
        round: 1,
        casterId: 'mage',
        caster: mage,
        dc: 12,
        centre: { x: 4, y: 4 },
    }) as BattleMapConfig;

const boom = {
    effects: [{ kind: 'dealDamage' as const, amount: 3, damageType: 'fire' }],
};

describe('8a zone creation', () => {
    it('keeps the runtime of a classic zone unchanged', () => {
        const map = cast({ rounds: 5, onEnter: boom });

        const zone = Object.values(map.spellZones ?? {})[0];

        expect(Object.keys(zone).sort()).toEqual(
            [
                'casterId',
                'centre',
                'dc',
                'side',
                'spellId',
                'spellName',
                'triggers',
                'untilRound',
            ].sort()
        );
    });

    it('registers a hidden-only zone with offsets and castRound', () => {
        const map = cast({ hidden: true });

        const zone = Object.values(map.spellZones ?? {})[0];

        expect(zone.hidden).toBe(true);
        expect(zone.castRound).toBe(1);
        expect(zone.offsets).toHaveLength(9);
        expect(zone.offsets).toContainEqual({ x: -1, y: -1 });
        expect(zone.offsets).toContainEqual({ x: 0, y: 0 });
        expect(zone.offsets).toContainEqual({ x: 1, y: 1 });
    });

    it('zoneHasRuntime sees new fields', () => {
        expect(zoneHasRuntime({ rounds: 3 })).toBe(false);
        expect(zoneHasRuntime({ rounds: 3, suppress: 'magic' })).toBe(true);
        expect(zoneHasRuntime({ onRound: [{ round: 2, ...boom }] })).toBe(true);
    });

    it('a timeless trap has no untilRound and survives pruning', () => {
        const map = cast({ hidden: true, onEnter: boom });

        const zone = Object.values(map.spellZones ?? {})[0];

        expect(zone.untilRound).toBeUndefined();
        expect(map.terrain?.['4:4'].untilRound).toBeUndefined();
        expect(pruneExpiredTerrain(map, 99999)).toBeNull();
    });

    it('a DM barrier without untilRound is still pruned', () => {
        const map: BattleMapConfig = {
            ...blank,
            terrain: { '1:1': { kind: 'barrier' } },
        };

        expect(pruneExpiredTerrain(map, 1)?.terrain).toBeUndefined();
    });
});

describe('8a fireTrigger zone lifecycle', () => {
    const ctx = (map: BattleMapConfig) => ({
        map,
        round: 2,
        rng: () => 0,
        rules: DEFAULT_RULES,
    });

    const fire = (map: BattleMapConfig) => {
        const zoneId = Object.keys(map.spellZones ?? {})[0];

        const z = map.spellZones![zoneId];

        return fireTrigger(
            [mage, foe],
            {
                casterId: 'mage',
                spellId: z.spellId,
                spellName: z.spellName,
                side: z.side,
                hitKey: zoneId,
                zoneId,
            },
            boom,
            'onEnter',
            'foe',
            ctx(map)
        );
    };

    it('clears hidden after the first fire', () => {
        const fired = fire(cast({ hidden: true, onEnter: boom }));

        const zone = Object.values(fired.map?.spellZones ?? {})[0];

        expect(fired.failed).toBe(true);
        expect(zone).toBeDefined();
        expect(zone.hidden).toBeUndefined();
    });

    it('consumeOnFire removes cells and registry but still applies', () => {
        const fired = fire(cast({ consumeOnFire: true, onEnter: boom }));

        expect(fired.map?.spellZones).toBeUndefined();
        expect(fired.map?.terrain).toBeUndefined();
        expect(
            fired.participants.find((p) => p.basicInfo.id === 'foe')
                ?.combatStats.currentHp
        ).toBeLessThan(foe.combatStats.currentHp);
    });

    it('returns no map for a classic zone', () => {
        expect(fire(cast({ rounds: 5, onEnter: boom })).map).toBeUndefined();
    });
});
