import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import { opaqueZoneKey } from '@/lib/server/battles/spell/zone-key';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { attackSegment } from '@/lib/utils/battle/grid/obstacles/wall-segments';
import { spellTerrainEffects } from '@/lib/utils/battle/spell/terrain-effects';
import { fireZoneTrigger } from '@/lib/utils/battle/spell/zones/fire';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type {
    CreateTerrainEffect,
    ZoneTrigger,
} from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

const spell = { id: 'ice', name: 'Ice', level: 6 } as unknown as CastableSpell;

const remnant: ZoneTrigger = {
    save: { ability: 'constitution' },
    saveHalf: true,
    upcastDice: 1,
    effects: [
        {
            kind: 'when',
            if: { type: 'saveResult', result: 'fail' },
            then: [{ kind: 'dealDamage', amount: '5d6', damageType: 'cold' }],
        },
        {
            kind: 'when',
            if: { type: 'saveResult', result: 'success' },
            then: [
                {
                    kind: 'dealDamage',
                    amount: { formula: 'floor(5d6/2)' },
                    damageType: 'cold',
                },
            ],
        },
    ],
};

const effect = (withRemnant: boolean): CreateTerrainEffect =>
    ({
        kind: 'createTerrain',
        terrain: 'wall',
        shape: 'cell',
        cells: 4,
        rounds: 10,
        segment: {
            feet: 10,
            ac: 12,
            hp: { formula: '1' },
            ...(withRemnant && { remnant }),
        },
    }) as CreateTerrainEffect;

const cast = (withRemnant: boolean, castLevel = 6) =>
    spellTerrainEffects({
        zoneKey: opaqueZoneKey,
        map: testMap(12, 12),
        effects: [effect(withRemnant)],
        spell,
        caster: placed('mage', { at: { x: 0, y: 0 } }),
        participants: [],
        targetIds: [],
        cells: ['2:5', '3:5', '4:5', '5:5'],
        round: 1,
        cellFeet: 5,
        castLevel,
        concentrationOf: { casterId: 'mage', castId: 'c1' },
    })!;

const smash = (map: ReturnType<typeof cast>) => {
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
                damageType: 'fire',
            } as never,
        ],
    });

    return attackSegment({
        map,
        attacker: hero,
        attack: hero.battleData.attacks[0],
        segmentId: id,
        rng: () => 0.5,
        rules: DEFAULT_RULES,
        d20: 15,
    }).map;
};

const mage = (): BattleParticipant => {
    const base = createMockParticipant();

    return {
        ...base,
        basicInfo: { ...base.basicInfo, id: 'mage' },
        battleData: {
            ...base.battleData,
            activeEffects: [
                {
                    id: 'conc',
                    name: 'Ice',
                    type: 'buff',
                    duration: 10,
                    appliedAt: { round: 1, timestamp: new Date(0) },
                    effects: [],
                    concentration: { castId: 'c1', spellName: 'Ice' },
                },
            ],
        },
    };
};

const foe = (): BattleParticipant => {
    const base = createMockParticipant();

    return {
        ...base,
        basicInfo: {
            ...base.basicInfo,
            id: 'foe',
            side: ParticipantSide.ENEMY,
        },
        combatStats: { ...base.combatStats, currentHp: 100, maxHp: 100 },
    };
};

const enter = (base: ReturnType<typeof cast>, dc: number, round = 2) => {
    const [zoneId] = Object.keys(base.spellZones ?? {});

    const zone = { ...base.spellZones![zoneId], dc };

    const map = { ...base, spellZones: { ...base.spellZones, [zoneId]: zone } };

    const out = fireZoneTrigger(
        [mage(), foe()],
        zoneId,
        zone.triggers.onEnter,
        'onEnter',
        'foe',
        { map, round, rng: () => 0.5, rules: DEFAULT_RULES }
    );

    return out.participants.find((p) => p.basicInfo.id === 'foe')!.combatStats
        .currentHp;
};

describe('wall segment remnant zone', () => {
    it('a destroyed segment leaves hazard cells owned by the zone', () => {
        const map = smash(cast(true));

        const zoneId = Object.keys(map.spellZones ?? {})[0];

        const left = Object.values(map.terrain ?? {}).filter(
            (c) => c.zoneId === zoneId && c.kind === 'hazard'
        );

        expect(left.length).toBeGreaterThan(0);
        expect(map.spellZones?.[zoneId].side).toBe('all');
    });

    it('without remnant the cells are removed as before', () => {
        const map = smash(cast(false));

        expect(map.terrain?.['2:5']).toBeUndefined();
    });

    it('entering the frigid air: Con fail 5d6, success half; upcast adds 1d6 per level', () => {
        const map = smash(cast(true));

        expect(enter(map, 99)).toBe(80);
        expect(enter(map, 0)).toBe(90);

        const up = smash(cast(true, 8));

        expect(enter(up, 99)).toBe(72);
    });

    it('a second entry in the same round does not fire again', () => {
        const map = smash(cast(true));

        const [zoneId] = Object.keys(map.spellZones ?? {});

        const ctx = { map, round: 2, rng: () => 0.5, rules: DEFAULT_RULES };

        const first = fireZoneTrigger(
            [mage(), foe()],
            zoneId,
            map.spellZones![zoneId].triggers.onEnter,
            'onEnter',
            'foe',
            ctx
        );

        const second = fireZoneTrigger(
            first.participants,
            zoneId,
            map.spellZones![zoneId].triggers.onEnter,
            'onEnter',
            'foe',
            ctx
        );

        expect(second.participants).toBe(first.participants);
    });
});
