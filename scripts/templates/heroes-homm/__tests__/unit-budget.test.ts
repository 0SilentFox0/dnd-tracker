import { describe, expect, it } from 'vitest';

import { getAttackAbilityModifier } from '@/lib/utils/common/calculations';
import { diceAverage } from '@/lib/utils/common/dice';
import { HEROES, packAbilities } from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';
import type { BattleAttack } from '@/types/battle';

const BUDGET: Record<number, { hp: number; damage: number }> = {
    1: { hp: 28, damage: 6.8 },
    2: { hp: 41, damage: 9.3 },
    3: { hp: 55, damage: 11.7 },
    4: { hp: 76, damage: 17 },
    5: { hp: 107, damage: 21.8 },
    6: { hp: 154, damage: 29 },
    7: { hp: 220, damage: 41.4 },
};

const TOLERANCE = 0.25;

/** First unit of each tier of a race; the pack does not store the role. */
const BASE_UNITS = new Set([
    'humans-peasant',
    'humans-archer',
    'humans-swordsman',
    'humans-griffin',
    'humans-monk',
    'humans-knight',
    'humans-angel',
    'dark-elves-scout',
    'dark-elves-blood-maiden',
    'dark-elves-minotaur',
    'dark-elves-dark-rider',
    'dark-elves-hydra',
    'dark-elves-shadow-witch',
    'dark-elves-shadow-dragon',
    'mages-gremlin',
    'mages-gargoyle',
    'mages-golem',
    'mages-mage',
    'mages-genie',
    'mages-rakshasa-princess',
    'mages-colossus',
    'demons-imp',
    'demons-demon',
    'demons-hound',
    'demons-succubus',
    'demons-nightmare',
    'demons-cave-demon',
    'demons-devil',
    'elves-fairy',
    'elves-blade-dancer',
    'elves-archer',
    'elves-druid',
    'elves-unicorn',
    'elves-ent',
    'elves-green-dragon',
    'dwarves-mountain-defender',
    'dwarves-spear-thrower',
    'dwarves-bear-rider',
    'dwarves-bonecrusher',
    'dwarves-rune-priest',
    'dwarves-thane',
    'dwarves-fire-dragon',
    'orcs-goblin',
    'orcs-centaur',
    'orcs-warrior',
    'orcs-shaman',
    'orcs-slayer',
    'orcs-wyvern',
    'orcs-cyclops',
    'necromancers-skeleton',
    'necromancers-zombie',
    'necromancers-ghost',
    'necromancers-vampire',
    'necromancers-lich',
    'necromancers-wraith',
    'necromancers-bone-dragon',
    'neutral-death-avatar',
]);

const BUDGET_EXCEPTIONS: Record<string, string> = {
    'dark-elves-assassin':
        '1d6+1 +4 СПР (8.5) вище порога T1-upgrade ranged (8.1): найменший крок кубика на малих числах; сила в отруті (DoT не рахується)',
    'mages-senior-gremlin':
        '1d6+1 +4 СПР (8.5) вище порога T1-upgrade ranged (8.1): найменший крок кубика на малих числах; сила в Ремонті',
    'mages-gremlin-saboteur':
        '1d6+1 +4 СПР (8.5) вище порога T1-alt ranged (8.1): найменший крок кубика на малих числах; сила в Саботажі',
    'necromancers-skeleton-archer':
        '1d6+1 +4 СПР (8.5) вище порога T1-upgrade ranged (8.1): найменший крок кубика на малих числах; ціна — найменше HP серед T1-покращень',
};

type Row = Parameters<typeof getAttackAbilityModifier>[0] & {
    slug: string;
    level: number;
    maxHp: number;
    attacks: BattleAttack[];
    knownSpells?: string[];
    levelScaling?: unknown;
};

const UNITS = HEROES.rows('units') as unknown as Row[];

/** Real hit as in battle: dice + extra dice + the STR/DEX modifier. */
function averageHit(unit: Row): number {
    const extra = packAbilities('units', unit.slug)
        .filter((a) => a.id.startsWith('unit-extra-damage'))
        .flatMap((a) => a.effects)
        .reduce(
            (sum, e) =>
                sum +
                (e.kind === 'dealDamage' && typeof e.amount === 'string'
                    ? diceAverage(e.amount)
                    : 0),
            0
        );

    const [{ damageDice, type }] = unit.attacks;

    return (
        diceAverage(damageDice) + extra + getAttackAbilityModifier(unit, type)
    );
}

describe('unit budget', () => {
    for (const unit of UNITS.filter(
        (u) => !u.levelScaling && !(u.slug in BUDGET_EXCEPTIONS)
    )) {
        it(`${unit.slug} is within budget`, () => {
            const budget = BUDGET[unit.level];

            const roleFactor =
                (BASE_UNITS.has(unit.slug) ? 1 : 1.12) *
                (unit.attacks[0].type === 'ranged' || unit.knownSpells?.length
                    ? 0.85
                    : 1);

            expect(unit.maxHp, 'hp').toBeGreaterThanOrEqual(
                budget.hp * roleFactor * (1 - TOLERANCE)
            );
            expect(unit.maxHp, 'hp').toBeLessThanOrEqual(
                budget.hp * roleFactor * (1 + TOLERANCE)
            );
            expect(averageHit(unit), 'damage').toBeGreaterThanOrEqual(
                budget.damage * roleFactor * (1 - TOLERANCE)
            );
            expect(averageHit(unit), 'damage').toBeLessThanOrEqual(
                budget.damage * roleFactor * (1 + TOLERANCE)
            );
        });
    }

    it('has one base unit per race and tier', () => {
        const tiers = UNITS.filter((u) => BASE_UNITS.has(u.slug)).map(
            (u) => `${String(HEROES.bySlug('units', u.slug).raceId)}-${u.level}`
        );

        expect(tiers).toHaveLength(57);
        expect(new Set(tiers).size).toBe(57);
    });

    it('exceptions refer to existing units and give a reason', () => {
        for (const [key, reason] of Object.entries(BUDGET_EXCEPTIONS)) {
            expect(
                UNITS.some((u) => u.slug === key),
                key
            ).toBe(true);
            expect(reason.length, key).toBeGreaterThan(0);
        }
    });
});
