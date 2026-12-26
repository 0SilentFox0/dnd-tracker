import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { hasCondition } from '@/lib/utils/battle/conditions/query';
import {
    liftExpiredSuppression,
    suppressConditionsEffect,
    suppressedAt,
    suppressionFilter,
} from '@/lib/utils/battle/spell/suppress';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const blessFrom = (casterId: string): ActiveEffect => ({
    id: 'bless',
    name: 'Bless',
    type: 'buff',
    duration: 10,
    appliedAt: { round: 1, timestamp: new Date(0) },
    effects: [],
    abilityKey: 'spell:bless#0@x',
    source: { participantId: casterId, name: casterId },
    abilityEffects: [{ kind: 'modifyStat', stat: 'attackBonus', flat: 4 }],
});

const withEffect = (
    p: BattleParticipant,
    e: ActiveEffect
): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: [...p.battleData.activeEffects, e],
    },
});

const fieldMap = (cells: string[]): BattleMapConfig =>
    testMap(10, 3, {
        terrain: Object.fromEntries(
            cells.map((k) => [k, { kind: 'hazard' as const, zoneId: 'z' }])
        ),
        spellZones: {
            z: {
                casterId: 'owner',
                spellId: 'antimagic',
                spellName: 'Antimagic Field',
                side: 'all',
                triggers: {},
                suppress: 'magic',
            },
        },
    });

const bonus = (
    map: BattleMapConfig,
    ps: BattleParticipant[],
    id: string
): number => {
    const subject = ps.find((p) => p.basicInfo.id === id) as BattleParticipant;

    return collectModifiers(ps, id, { stat: 'attackBonus' }, [], {
        suppressed: suppressionFilter(
            { map, participants: ps, rules: DEFAULT_RULES },
            subject
        ),
    }).flat;
};

describe('suppress magic', () => {
    const owner = placed('owner', {
        side: ParticipantSide.ALLY,
        at: { x: 1, y: 0 },
    });

    const cleric = placed('cleric', {
        side: ParticipantSide.ALLY,
        at: { x: 9, y: 2 },
    });

    const inside = (id: string, casterId = 'cleric') =>
        withEffect(placed(id, { at: { x: 1, y: 1 } }), blessFrom(casterId));

    const map = fieldMap(['1:1', '1:0']);

    it('drops spell bonuses inside the field and restores them outside', () => {
        const hero = inside('hero');

        expect(
            suppressedAt(map, [owner, cleric, hero], hero, DEFAULT_RULES)
        ).toBe(true);
        expect(bonus(map, [owner, cleric, hero], 'hero')).toBe(0);

        const out = {
            ...hero,
            battleData: { ...hero.battleData, position: { x: 5, y: 1 } },
        };

        expect(
            suppressedAt(map, [owner, cleric, out], out, DEFAULT_RULES)
        ).toBe(false);
        expect(bonus(map, [owner, cleric, out], 'hero')).toBe(4);
    });

    it("keeps the zone owner's own spell effects", () => {
        const hero = inside('hero', 'owner');

        expect(bonus(map, [owner, cleric, hero], 'hero')).toBe(4);
    });

    it('keeps non-spell effects', () => {
        const hero = withEffect(placed('hero', { at: { x: 1, y: 1 } }), {
            ...blessFrom('cleric'),
            abilityKey: 'potion',
        });

        expect(bonus(map, [owner, cleric, hero], 'hero')).toBe(4);
    });

    it('anchored zone suppresses within its radius', () => {
        const bearer = withEffect(owner, {
            ...blessFrom('owner'),
            id: 'aura',
            abilityEffects: [],
            anchoredZone: {
                casterId: 'owner',
                spellId: 'antimagic',
                spellName: 'Antimagic Field',
                radiusFeet: 10,
                side: 'all',
                suppress: 'magic',
            },
        });

        const near = inside('near');

        const far = {
            ...inside('far'),
            battleData: {
                ...inside('far').battleData,
                position: { x: 9, y: 2 },
            },
        };

        const bare = testMap(10, 3);

        expect(
            suppressedAt(bare, [bearer, near, far], near, DEFAULT_RULES)
        ).toBe(true);
        expect(
            suppressedAt(bare, [bearer, near, far], far, DEFAULT_RULES)
        ).toBe(false);
    });

    it('has no filter when no suppress zone exists', () => {
        const hero = inside('hero');

        expect(
            suppressionFilter(
                {
                    map: testMap(10, 3),
                    participants: [hero],
                    rules: DEFAULT_RULES,
                },
                hero
            )
        ).toBeUndefined();
    });
});

describe('suppressConditions', () => {
    const frightened: ActiveEffect = {
        id: 'f',
        name: 'Frightened',
        type: 'condition',
        duration: 20,
        appliedAt: { round: 1, timestamp: new Date(0) },
        effects: [{ type: 'frightened', value: 0 }],
    };

    it('hides the condition for N rounds, then it returns', () => {
        const target = withEffect(placed('t'), frightened);

        const calm = suppressConditionsEffect(
            target,
            { conditions: ['frightened'], rounds: 10 },
            3
        );

        expect(calm.battleData.activeEffects[0].suppressedUntil).toBe(12);
        expect(hasCondition(target, 'frightened')).toBe(true);
        expect(hasCondition(calm, 'frightened')).toBe(false);

        expect(liftExpiredSuppression(calm, 12)).toBe(calm);

        const back = liftExpiredSuppression(calm, 13);

        expect(
            back.battleData.activeEffects[0].suppressedUntil
        ).toBeUndefined();
        expect(hasCondition(back, 'frightened')).toBe(true);
    });

    it('leaves other conditions untouched', () => {
        const target = withEffect(placed('t'), frightened);

        expect(
            suppressConditionsEffect(
                target,
                { conditions: ['charmed'], rounds: 10 },
                1
            )
        ).toBe(target);
    });
});
