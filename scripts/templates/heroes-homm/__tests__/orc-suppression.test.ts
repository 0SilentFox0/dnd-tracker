import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { pickHighestPerLine } from '@/lib/utils/abilities/build/resolve';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { syncMapAuras } from '@/lib/utils/abilities/engine/effects/map-auras';
import { AbilitySchema } from '@/lib/utils/abilities/schema';
import { castSpell } from '@/lib/utils/battle/spell';
import { computeSpellPower } from '@/lib/utils/battle/spell/numbers/power';
import { weakenedAmount } from '@/lib/utils/battle/spell/numbers/weaken';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { HEROES, packAbilities, packSpell } from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';
import type { AbilitySource, ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const SCHOOLS = [
    { slug: 'light', school: 'light', spell: 'divine-retribution' },
    { slug: 'dark', school: 'darkness', spell: 'curse-of-the-netherworld' },
    { slug: 'chaos', school: 'chaos', spell: 'eldritch-arrow' },
    { slug: 'nature', school: 'nature', spell: 'moonbeam' },
] as const;

const LEVELS = ['basic', 'advanced', 'expert'] as const;

const map: BattleMapConfig = {
    cols: 14,
    rows: 14,
    background: null,
    opacity: 0.3,
};

const levelSlug = (slug: string, level: number) =>
    `suppression-${slug}-${LEVELS[level]}`;

const sourceOf = (slug: string, i: number): AbilitySource => ({
    type: 'skill',
    id: levelSlug(slug, i),
    name: 'x',
    icon: null,
    line: {
        mainSkillId: `suppression-${slug}`,
        level: LEVELS[i],
        levelNode: true,
    },
});

const abilitiesOf = (slug: string, level: number): ResolvedAbility[] => {
    const id = levelSlug(slug, level);

    return [resolved(packAbilities('skills', id)[0], { id })];
};

const orcWith = (
    abilities: ResolvedAbility[],
    x: number,
    y = 5,
    id = 'orc'
): BattleParticipant => {
    const p = makeParticipant({ id, abilities });

    return { ...p, battleData: { ...p.battleData, position: { x, y } } };
};

const caster = (x: number, y = 5): BattleParticipant => {
    const p = makeParticipant({
        id: 'mage',
        side: ParticipantSide.ENEMY,
        level: 8,
    });

    return { ...p, battleData: { ...p.battleData, position: { x, y } } };
};

const POWER_ROLLS = [6, 6, 6, 6];

function damageDealt(
    orc: BattleParticipant,
    mage: BattleParticipant,
    spellKey: string
): number {
    const [o, m] = syncMapAuras([orc, mage], map);

    const target = {
        ...o,
        combatStats: { ...o.combatStats, currentHp: 500, maxHp: 500 },
    };

    const r = castSpell({
        rules: DEFAULT_RULES,
        caster: m,
        spell: packSpell(spellKey),
        targetIds: ['orc'],
        allParticipants: [m, target],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [...POWER_ROLLS, ...POWER_ROLLS, ...POWER_ROLLS],
        rng: () => 0.5,
        isDMCast: true,
    });

    expect(r.success, 'cast failed').toBe(true);

    const after = r.allParticipantsUpdated.find(
        (p) => p.basicInfo.id === 'orc'
    );

    return 500 - (after?.combatStats.currentHp ?? 500);
}

describe('orc magic suppression branches', () => {
    it('has one school-less branch per magic school: 3 levels, no circles', () => {
        const { skills } = HEROES.bySlug('skillTrees', 'orcs') as unknown as {
            skills: { mainSkills: { id: string; levels: object }[] };
        };

        for (const { slug } of SCHOOLS) {
            const key = `suppression-${slug}`;

            expect(
                HEROES.bySlug('main-skills', key).spellGroupId
            ).toBeUndefined();
            expect(
                HEROES.rows('skills')
                    .filter((s) => s.mainSkillId === key)
                    .map((s) => s.slug)
                    .sort()
            ).toEqual(LEVELS.map((_, i) => levelSlug(slug, i)).sort());

            const tree = skills.mainSkills.find(({ id }) => id === key);

            expect(
                Object.values(tree?.levels ?? {}).flatMap((circles) =>
                    Object.values(circles as object).flat()
                )
            ).toEqual([]);
            expect(tree, key).toBeDefined();
        }
    });

    it('levels are a radius-3 aura of -10/-20/-30 % magic damage of exactly their school', () => {
        for (const { slug, school } of SCHOOLS)
            LEVELS.forEach((_, i) => {
                const [a] = packAbilities('skills', levelSlug(slug, i));

                expect(
                    AbilitySchema.safeParse(a).success,
                    levelSlug(slug, i)
                ).toBe(true);
                expect(a.params?.auraRadius).toBe(3);
                expect(a.effects).toEqual([
                    {
                        kind: 'damageBonus',
                        filter: { kind: 'magic', school },
                        percent: -10 * (i + 1),
                        target: 'nearbyEnemies',
                    },
                ]);
            });
    });

    it('only the highest learned level of a school counts (no stacking)', () => {
        const picked = pickHighestPerLine(
            [0, 1, 2].map((i) => ({
                item: i,
                source: sourceOf('chaos', i),
            }))
        );

        expect(picked.map((x) => x.item)).toEqual([2]);
    });

    for (const { slug, school, spell } of SCHOOLS) {
        describe(`${slug}`, () => {
            it('weakens an enemy caster of the school by the level percent within 3 cells only', () => {
                for (const level of [0, 1, 2]) {
                    const base = damageDealt(orcWith([], 5), caster(8), spell);

                    const near = damageDealt(
                        orcWith(abilitiesOf(slug, level), 5),
                        caster(8),
                        spell
                    );

                    const far = damageDealt(
                        orcWith(abilitiesOf(slug, level), 5),
                        caster(9),
                        spell
                    );

                    expect(near, `${slug} L${level + 1}`).toBeLessThan(base);
                    expect(far).toBe(base);
                }
            });

            it('percent is exact in spell power: trunc(dice * pct) is cut off the dice sum', () => {
                const mage = caster(8);

                for (const level of [0, 1, 2]) {
                    const [o, m] = syncMapAuras(
                        [orcWith(abilitiesOf(slug, level), 5), mage],
                        map
                    );

                    const power = (c: BattleParticipant) =>
                        computeSpellPower({
                            caster: c,
                            rules: DEFAULT_RULES,
                            groupId: school,
                            rolls: [6, 6, 6],
                            participants: [c, o],
                        }).damage;

                    expect(power(mage) - power(m)).toBe(
                        Math.trunc((18 * 10 * (level + 1)) / 100)
                    );
                }
            });

            it('leaves spells of other schools untouched', () => {
                const other = SCHOOLS.find((s) => s.slug !== slug);

                if (!other) throw new Error('no other school');

                const base = damageDealt(
                    orcWith([], 5),
                    caster(8),
                    other.spell
                );

                const hit = damageDealt(
                    orcWith(abilitiesOf(slug, 2), 5),
                    caster(8),
                    other.spell
                );

                expect(hit).toBe(base);
            });
        });
    }

    it('different schools are independent lines', () => {
        const both = [...abilitiesOf('chaos', 2), ...abilitiesOf('light', 0)];

        const chaos = damageDealt(
            orcWith(both, 5),
            caster(8),
            'eldritch-arrow'
        );

        const chaosOnly = damageDealt(
            orcWith(abilitiesOf('chaos', 2), 5),
            caster(8),
            'eldritch-arrow'
        );

        expect(chaos).toBe(chaosOnly);
    });
});

describe('suppression marks and the school match', () => {
    const power = (
        mage: BattleParticipant,
        others: BattleParticipant[],
        groupId: string | null,
        rolls = [6, 6, 6]
    ) =>
        computeSpellPower({
            caster: mage,
            rules: DEFAULT_RULES,
            groupId,
            rolls,
            participants: [mage, ...others],
        });

    const marked = (orcs: BattleParticipant[]) => {
        const out = syncMapAuras([...orcs, caster(8)], map);

        return {
            orcs: out.slice(0, orcs.length),
            mage: out[orcs.length],
        };
    };

    it('marks enemies in range with school and percent and applies no damage bonus', () => {
        const { orcs, mage } = marked([
            orcWith(abilitiesOf('chaos', 1), 5),
        ]);

        const [mark] = mage.battleData.activeEffects;

        expect(mark.effects).toEqual([
            {
                type: 'magicSuppression',
                value: 20,
                isPercentage: true,
                damageType: 'chaos',
            },
        ]);
        expect(mark.abilityEffects).toEqual([]);
        expect(
            collectModifiers([mage, ...orcs], 'mage', {
                damage: { kind: 'magic', school: 'chaos' },
            }).percent
        ).toBe(0);
    });

    it('a spell without a school is never suppressed', () => {
        const all = SCHOOLS.flatMap((x) => abilitiesOf(x.slug, 2));

        const { orcs, mage } = marked([orcWith(all, 5)]);

        const plain = power(caster(8), [], null);

        expect(power(mage, orcs, null).damage).toBe(plain.damage);
        expect(power(mage, orcs, null).breakdown).toEqual(plain.breakdown);
    });

    it('levels and several orc heroes do not stack: the highest mark wins', () => {
        const base = power(caster(8), [], 'chaos').damage;

        const one = marked([orcWith(abilitiesOf('chaos', 2), 5)]);

        const cut = base - power(one.mage, one.orcs, 'chaos').damage;

        expect(cut).toBe(Math.trunc((18 * 30) / 100));

        const two = marked([
            orcWith(abilitiesOf('chaos', 2), 5, 5, 'orc'),
            orcWith(abilitiesOf('chaos', 2), 6, 5, 'orc2'),
        ]);

        expect(base - power(two.mage, two.orcs, 'chaos').damage).toBe(cut);

        const mixed = marked([
            orcWith(abilitiesOf('chaos', 0), 5, 5, 'orc'),
            orcWith(abilitiesOf('chaos', 2), 6, 5, 'orc2'),
        ]);

        expect(base - power(mixed.mage, mixed.orcs, 'chaos').damage).toBe(cut);

        const schools = marked([
            orcWith(
                [...abilitiesOf('chaos', 0), ...abilitiesOf('light', 2)],
                5
            ),
        ]);

        expect(base - power(schools.mage, schools.orcs, 'chaos').damage).toBe(
            Math.trunc((18 * 10) / 100)
        );
    });

    it('a small dice sum is not over-cut (10 % of 7 is nothing)', () => {
        const base = power(caster(8), [], 'chaos', [3, 4]).damage;

        const { orcs, mage } = marked([orcWith(abilitiesOf('chaos', 0), 5)]);

        expect(power(mage, orcs, 'chaos', [3, 4]).damage).toBe(base);
    });

    it('shows the cut as a signed breakdown row', () => {
        const { orcs, mage } = marked([orcWith(abilitiesOf('chaos', 2), 5)]);

        const rows = power(mage, orcs, 'chaos').breakdown;

        expect(rows.some((r) => String(r.value ?? '').includes('-30% (-5)'))).toBe(
            true
        );
    });

    const cast = (
        spellKey: string,
        orcs: BattleParticipant[],
        targetIds: string[],
        others: BattleParticipant[]
    ) => {
        const out = syncMapAuras([...orcs, caster(8), ...others], map);

        const mage = out[orcs.length];

        const r = castSpell({
            rules: DEFAULT_RULES,
            caster: mage,
            spell: packSpell(spellKey),
            targetIds,
            allParticipants: out,
            currentRound: 1,
            battleId: 'b',
            diceRolls: [6, 6, 6, 6],
            rng: () => 0.5,
            isDMCast: true,
        });

        expect(r.success, 'cast failed').toBe(true);

        return r.allParticipantsUpdated;
    };

    const friend = () => {
        const p = makeParticipant({
            id: 'friend',
            side: ParticipantSide.ENEMY,
            hp: 10,
            maxHp: 500,
        });

        return { ...p, battleData: { ...p.battleData, position: { x: 9, y: 5 } } };
    };

    const buffOf = (ps: BattleParticipant[]) =>
        ps
            .find((p) => p.basicInfo.id === 'friend')
            ?.battleData.activeEffects.find((e) => !e.zone);

    it.each([
        [0, 3, 3],
        [1, 2, 2],
        [2, 2, 2],
    ])(
        'weakens the buff a suppressed mage casts: Stoneskin at level %i is +%i armor for %i rounds',
        (level, armor, rounds) => {
            const ps = cast(
                'stoneskin',
                [orcWith(abilitiesOf('light', level), 5)],
                ['friend'],
                [friend()]
            );

            const buff = buffOf(ps);

            expect(buff?.abilityEffects).toMatchObject([
                { stat: 'armor', flat: armor },
            ]);
            expect(buff?.duration).toBe(rounds);
        }
    );

    it('a buff of another school is left alone', () => {
        const ps = cast(
            'stoneskin',
            [orcWith(abilitiesOf('chaos', 2), 5)],
            ['friend'],
            [friend()]
        );

        expect(buffOf(ps)?.abilityEffects).toMatchObject([
            { stat: 'armor', flat: 3 },
        ]);
        expect(buffOf(ps)?.duration).toBe(3);
    });

    it('weakens healing of the suppressed school and leaves another school alone', () => {
        const heal = (orcs: BattleParticipant[]) =>
            cast('healing-word', orcs, ['friend'], [friend()]).find(
                (p) => p.basicInfo.id === 'friend'
            )?.combatStats.currentHp ?? 0;

        const free = heal([orcWith([], 5)]);

        expect(heal([orcWith(abilitiesOf('light', 2), 5)])).toBe(free);

        const healed = free - 10;

        expect(heal([orcWith(abilitiesOf('nature', 2), 5)]) - 10).toBe(
            healed - Math.trunc((healed * 30) / 100)
        );
    });

    it('cuts the damage-over-time tick once and keeps its duration', () => {
        const dot = (orcs: BattleParticipant[]) =>
            cast('plague', orcs, ['target'], [
                makeParticipant({ id: 'target', hp: 500, maxHp: 500 }),
            ])
                .find((p) => p.basicInfo.id === 'target')
                ?.battleData.activeEffects.find((e) => e.dotDamage);

        const hit = dot([orcWith(abilitiesOf('dark', 2), 5)]);

        const free = dot([orcWith([], 5)]);

        expect(free?.dotDamage?.damagePerRound).toBeGreaterThan(1);
        expect(hit?.dotDamage?.damagePerRound).toBe(
            weakenedAmount(free?.dotDamage?.damagePerRound ?? 0, 30)
        );
        expect(hit?.duration).toBe(free?.duration);
    });
});
