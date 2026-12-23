import { describe, expect, it } from 'vitest';

import { setupXpBudget } from '@/lib/utils/battle/balance/setup';
import {
    computeXpBudget,
    encounterBudgetOf,
    pickXpRoster,
    resolveDifficulty,
} from '@/lib/utils/battle/balance/xp-budget';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { D20_ENCOUNTER_BUDGETS } from '@/systems/d20/rules/balance/encounter-budget';

const party = (n: number, level: number) =>
    Array.from({ length: n }, () => level);

describe('encounterBudgetOf', () => {
    const xpRules = {
        ...DEFAULT_RULES,
        encounters: { ...DEFAULT_RULES.encounters, balance: 'xp' as const },
    };

    it('is the budget of the system under the xp balance only', () => {
        expect(encounterBudgetOf(xpRules)).toBe(D20_ENCOUNTER_BUDGETS['2014']);
        expect(encounterBudgetOf(DEFAULT_RULES)).toBeUndefined();
    });

    it('a system without a budget gives none, whatever the rules say', () => {
        expect(
            encounterBudgetOf({ ...xpRules, system: { key: 'wfrp' } })
        ).toBeUndefined();
    });

    it('a difficulty of another budget falls back to the default', () => {
        const budget = D20_ENCOUNTER_BUDGETS['2014'];

        expect(resolveDifficulty(budget, 'deadly')).toBe('deadly');
        expect(resolveDifficulty(budget, 'low')).toBe('medium');
        expect(resolveDifficulty(budget, undefined)).toBe('medium');
    });
});

describe('computeXpBudget', () => {
    const ogres = { unitId: 'ogre', quantity: 2, xp: 450 };

    it('2014: XP × множник, найвищий досягнутий поріг', () => {
        expect(
            computeXpBudget({
                budget: D20_ENCOUNTER_BUDGETS['2014'],
                heroLevels: party(4, 3),
                enemies: [ogres],
            })
        ).toEqual({
            enemyXp: 900,
            adjustedXp: 1350,
            multiplier: 1.5,
            thresholds: { easy: 300, medium: 600, hard: 900, deadly: 1600 },
            difficulty: 'hard',
            missingCr: [],
        });
    });

    it('2024: без множника', () => {
        const r = computeXpBudget({
            budget: D20_ENCOUNTER_BUDGETS['2024'],
            heroLevels: party(4, 3),
            enemies: [ogres],
        });

        expect(r).toMatchObject({
            enemyXp: 900,
            adjustedXp: 900,
            multiplier: 1,
            difficulty: 'moderate',
        });
    });

    it('мала група підвищує складність; нижче першого порогу — дрібниця', () => {
        expect(
            computeXpBudget({
                budget: D20_ENCOUNTER_BUDGETS['2014'],
                heroLevels: party(2, 3),
                enemies: [{ unitId: 'ogre', quantity: 1, xp: 450 }],
            }).difficulty
        ).toBe('hard');
        expect(
            computeXpBudget({
                budget: D20_ENCOUNTER_BUDGETS['2014'],
                heroLevels: party(4, 3),
                enemies: [{ unitId: 'wolf', quantity: 1, xp: 50 }],
            }).difficulty
        ).toBe('trivial');
    });

    it('юніти без CR — у missingCr, не впливають на XP і множник', () => {
        const r = computeXpBudget({
            budget: D20_ENCOUNTER_BUDGETS['2014'],
            heroLevels: party(4, 3),
            enemies: [
                { unitId: 'homm', quantity: 5, xp: null },
                { unitId: 'ogre', quantity: 1, xp: 450 },
            ],
        });

        expect(r).toMatchObject({
            enemyXp: 450,
            multiplier: 1,
            adjustedXp: 450,
            difficulty: 'easy',
            missingCr: ['homm'],
        });
        expect(
            computeXpBudget({
                budget: D20_ENCOUNTER_BUDGETS['2024'],
                heroLevels: [3],
                enemies: [{ unitId: 'homm', quantity: 1, xp: null }],
            }).difficulty
        ).toBe('trivial');
    });
});

describe('pickXpRoster', () => {
    const library = [
        { unitId: 'wolf', xp: 50, raceId: null },
        { unitId: 'ogre', xp: 450, raceId: 'giants' },
        { unitId: 'homm', raceId: null },
        { unitId: 'phoenix', xp: 3900, raceId: null, summon: true },
    ];

    it('2014: точне попадання в поріг (вовки ×6 = 300 × 2 = 600)', () => {
        expect(
            pickXpRoster({
                budget: D20_ENCOUNTER_BUDGETS['2014'],
                heroLevels: party(4, 3),
                library,
                difficulty: 'medium',
            })
        ).toEqual({ unitId: 'wolf', quantity: 6 });
    });

    it('2024: нічия — менша кількість', () => {
        const lib = [
            { unitId: 'goblin', xp: 50, raceId: null },
            { unitId: 'orc', xp: 100, raceId: null },
        ];

        expect(
            pickXpRoster({
                budget: D20_ENCOUNTER_BUDGETS['2024'],
                heroLevels: party(4, 1),
                library: lib,
                difficulty: 'moderate',
            })
        ).toEqual({ unitId: 'orc', quantity: 3 });
    });

    it('фільтр раси, без героїв — null', () => {
        expect(
            pickXpRoster({
                budget: D20_ENCOUNTER_BUDGETS['2014'],
                heroLevels: party(4, 3),
                library,
                difficulty: 'medium',
                raceId: 'giants',
            })
        ).toEqual({ unitId: 'ogre', quantity: 1 });
        expect(
            pickXpRoster({
                budget: D20_ENCOUNTER_BUDGETS['2014'],
                heroLevels: [],
                library,
                difficulty: 'medium',
            })
        ).toBeNull();
    });
});

describe('setupXpBudget', () => {
    const stats = {
        characterStats: {
            h1: { dpr: 10, hp: 30, level: 3 },
            h2: { dpr: 10, hp: 30, level: 3 },
            npc: { dpr: 10, hp: 30, level: 9 },
        },
        unitStats: {
            ogre: {
                dpr: 9,
                hp: 60,
                kpi: 0.15,
                name: 'Огр',
                level: 3,
                raceId: null,
                xp: 450,
            },
            gob: {
                dpr: 3,
                hp: 7,
                kpi: 0.4,
                name: 'Гоблін',
                level: 1,
                raceId: null,
            },
        },
    };

    it('герої-союзники дають рівні, вороги-юніти — XP; NPC-вороги ігноруються', () => {
        const r = setupXpBudget(
            [
                { id: 'h1', type: 'character', side: 'ally' },
                { id: 'h2', type: 'character', side: 'ally' },
                { id: 'npc', type: 'character', side: 'enemy' },
                { id: 'ogre', type: 'unit', side: 'enemy', quantity: 1 },
                { id: 'gob', type: 'unit', side: 'enemy', quantity: 3 },
            ],
            stats,
            D20_ENCOUNTER_BUDGETS['2014']
        );

        expect(r).toMatchObject({
            enemyXp: 450,
            multiplier: 1.5,
            adjustedXp: 675,
            thresholds: { easy: 150, medium: 300, hard: 450, deadly: 800 },
            difficulty: 'hard',
            missingCr: ['gob'],
        });
    });

    it('немає героїв або ворогів — null', () => {
        expect(
            setupXpBudget(
                [{ id: 'ogre', type: 'unit', side: 'enemy' }],
                stats,
                D20_ENCOUNTER_BUDGETS['2014']
            )
        ).toBeNull();
        expect(
            setupXpBudget(
                [{ id: 'h1', type: 'character', side: 'ally' }],
                stats,
                D20_ENCOUNTER_BUDGETS['2014']
            )
        ).toBeNull();
    });
});
