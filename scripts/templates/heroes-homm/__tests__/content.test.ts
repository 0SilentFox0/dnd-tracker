import { describe, expect, it } from 'vitest';

import {
    HEROES,
    packAbilities,
    packSpell,
} from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';
import {
    type LevelScaling,
    scaleSummon,
} from '@/lib/utils/units/level-scaling';
import type { BattleParticipant } from '@/types/battle';

const LEVELS = ['basic', 'advanced', 'expert'];

const BRANCHES_BY_RACE: Record<string, string[]> = {
    humans: ['leadership', 'ranged', 'attack', 'defense', 'light'],
    necromancers: ['ranged', 'attack', 'defense', 'dark'],
    demons: ['attack', 'defense', 'ranged', 'dark', 'leadership', 'chaos'],
    elves: ['leadership', 'ranged', 'attack', 'defense', 'nature'],
    dwarves: ['leadership', 'ranged', 'attack', 'defense', 'light'],
    mages: ['light', 'dark', 'chaos', 'nature', 'defense', 'leadership'],
    'dark-elves': ['attack', 'defense', 'ranged', 'dark', 'chaos'],
    orcs: [
        'leadership',
        'ranged',
        'attack',
        'defense',
        'warcries',
        'suppression-light',
        'suppression-dark',
        'suppression-chaos',
        'suppression-nature',
    ],
};

const BRANCHES = [...new Set(Object.values(BRANCHES_BY_RACE).flat())];

const STATS_BY_RACE: Record<string, Record<string, number>> = {
    humans: { strength: 2, charisma: 1 },
    demons: { strength: 2, charisma: 1 },
    elves: { dexterity: 2, wisdom: 1 },
    necromancers: { intelligence: 2, constitution: 1 },
    mages: { intelligence: 2, wisdom: 1 },
    'dark-elves': { dexterity: 2, charisma: 1 },
    dwarves: { constitution: 2, strength: 1 },
    orcs: { strength: 2, constitution: 1 },
};

const LARGE_UNITS = [
    'dark-elves-black-dragon',
    'dark-elves-dark-rider',
    'dark-elves-deep-hydra',
    'dark-elves-gloom-rider',
    'dark-elves-hydra',
    'dark-elves-red-dragon',
    'dark-elves-rotting-hydra',
    'dark-elves-shadow-dragon',
    'dark-elves-swift-rider',
    'demons-archdemon',
    'demons-archdevil',
    'demons-cave-abomination',
    'demons-cave-demon',
    'demons-cave-lord',
    'demons-devil',
    'demons-gloom',
    'demons-hell-nightmare',
    'demons-nightmare',
    'dwarves-arkat-dragon',
    'dwarves-bear-rider',
    'dwarves-black-bear-rider',
    'dwarves-earl',
    'dwarves-fire-dragon',
    'dwarves-jarl',
    'dwarves-lava-dragon',
    'dwarves-thane',
    'dwarves-white-bear-rider',
    'elves-ancient-ent',
    'elves-crystal-dragon',
    'elves-emerald-dragon',
    'elves-ent',
    'elves-green-dragon',
    'elves-light-unicorn',
    'elves-unicorn',
    'elves-war-unicorn',
    'elves-wild-ent',
    'humans-angel',
    'humans-archangel',
    'humans-battle-griffin',
    'humans-champion',
    'humans-griffin',
    'humans-knight',
    'humans-paladin',
    'humans-royal-griffin',
    'humans-seraph',
    'mages-colossus',
    'mages-genie',
    'mages-genie-sultan',
    'mages-genie-vizier',
    'mages-rakshasa-kshatriya',
    'mages-rakshasa-princess',
    'mages-rakshasa-raja',
    'mages-storm-lord',
    'mages-titan',
    'necromancers-archlich',
    'necromancers-banshee',
    'necromancers-bone-dragon',
    'necromancers-death-herald',
    'necromancers-high-lich',
    'necromancers-lich',
    'necromancers-sorrow-dragon',
    'necromancers-spectral-dragon',
    'neutral-death-avatar',
    'neutral-phoenix',
    'orcs-bloodeyed-cyclops',
    'orcs-centaur',
    'orcs-centaur-marauder',
    'orcs-centaur-nomad',
    'orcs-cyclops',
    'orcs-foul-wyvern',
    'orcs-paokai',
    'orcs-untamed-cyclops',
    'orcs-wyvern',
];

type Circles = Record<string, unknown[]>;

const treeOf = (race: string) =>
    (
        HEROES.bySlug('skillTrees', race) as unknown as {
            skills: {
                mainSkills: { id: string; levels: Record<string, Circles> }[];
            };
        }
    ).skills.mainSkills;

const spells = HEROES.rows('spells').map((row) => ({
    slug: row.slug,
    description: String(row.description),
    ...packSpell(row.slug),
}));

const targetingOf = (slug: string) => packSpell(slug).definition.targeting;

describe('units of the heroes pack', () => {
    it('only the listed large creatures occupy 2x2', () => {
        const large = HEROES.rows('units').filter(
            (u) => Number(u.gridSize) !== 1
        );

        expect(large.every((u) => u.gridSize === 2)).toBe(true);
        expect(large.map((u) => u.slug).sort()).toEqual(LARGE_UNITS);
    });

    it('ability descriptions have no raw damage-type ids', () => {
        const raw = HEROES.rows('units')
            .flatMap((u) => packAbilities('units', u.slug))
            .map((a) => a.description ?? '')
            .filter((d) => /\([a-z]+(, [a-z]+)*\)/.test(d));

        expect(raw).toEqual([]);
    });

    it('proficiency grows with the tier', () => {
        const byTier = [2, 2, 3, 3, 4, 4, 5];

        for (const u of HEROES.rows('units'))
            expect(u.proficiencyBonus, u.slug).toBe(
                byTier[Number(u.level) - 1]
            );
    });

    it('scales the earth elemental to 73 HP at level 6', () => {
        const { maxHp, levelScaling } = HEROES.bySlug(
            'units',
            'neutral-earth-elemental'
        );

        const p = {
            combatStats: { maxHp, currentHp: maxHp },
            battleData: { attacks: [{ damageDice: '2d8', attackBonus: 3 }] },
        } as unknown as BattleParticipant;

        expect(
            scaleSummon(p, levelScaling as LevelScaling, 6).combatStats.maxHp
        ).toBe(73);
    });
});

describe('races and branches of the heroes pack', () => {
    it('has 8 races with 4 skills each and 11 personal skills', () => {
        const skills = HEROES.rows('skills').map(({ slug }) => slug);

        expect(
            HEROES.rows('races')
                .map(({ slug }) => slug)
                .sort()
        ).toEqual(Object.keys(BRANCHES_BY_RACE).sort());

        for (const race of Object.keys(BRANCHES_BY_RACE))
            expect(
                skills.filter((s) => s.startsWith(`racial-${race}-`)),
                race
            ).toHaveLength(4);

        expect(skills.filter((s) => s.startsWith('personal-'))).toHaveLength(
            11
        );
    });

    it.each(Object.entries(BRANCHES_BY_RACE))(
        '%s learns the agreed branches, and its tree has them',
        (race, branches) => {
            expect(HEROES.bySlug('races', race).availableSkills).toEqual(
                branches
            );
            expect(treeOf(race).map(({ id }) => id)).toEqual([
                ...branches,
                'racial',
            ]);
        }
    );

    it('has 13 branches with 3 levels; suppression ones have no circles', () => {
        expect(BRANCHES).toHaveLength(13);

        for (const branch of BRANCHES)
            for (const level of LEVELS)
                expect(
                    HEROES.bySlug('skills', `${branch}-${level}`).mainSkillId
                ).toBe(branch);

        for (const race of Object.keys(BRANCHES_BY_RACE))
            for (const { id, levels } of treeOf(race)) {
                if (id === 'racial') continue;

                expect(
                    ['circle3', 'circle2', 'circle1'].map(
                        (circle) => levels.basic?.[circle]?.length ?? 0
                    ),
                    `${race}/${id}`
                ).toEqual(id.startsWith('suppression-') ? [0, 0, 0] : [3, 2, 1]);
            }
    });

    it.each(Object.entries(STATS_BY_RACE))(
        '%s: a passive with stat bonuses and two traits',
        (race, stats) => {
            const [bonus, ...traits] = packAbilities('races', race);

            expect(bonus.id).toBe(`${race}-stats`);
            expect(bonus.effects).toEqual(
                Object.entries(stats).map(([stat, flat]) => ({
                    kind: 'modifyStat',
                    stat,
                    flat,
                }))
            );
            expect(traits).toHaveLength(2);

            const { statModifiers } = HEROES.bySlug('races', race)
                .passiveAbility as { statModifiers: object };

            expect(Object.keys(statModifiers).sort()).toEqual(
                Object.keys(stats).sort()
            );
        }
    );

    it('branch levels are absolute: the highest level replaces lower ones', () => {
        const values = (branch: string) =>
            LEVELS.map((level) => {
                const effect = packAbilities('skills', `${branch}-${level}`)[0]
                    .effects[0] as { percent?: number; flat?: number };

                return effect.percent ?? effect.flat;
            });

        for (const branch of ['attack', 'ranged', 'defense'])
            expect(values(branch), branch).toEqual([10, 20, 30]);

        expect(values('leadership')).toEqual([1, 2, 3]);

        const levelSkills = [
            ...BRANCHES,
            ...Object.keys(BRANCHES_BY_RACE).map((race) => `racial-${race}`),
        ].flatMap((owner) => LEVELS.map((level) => `${owner}-${level}`));

        for (const slug of levelSkills)
            expect(
                HEROES.bySlug('skills', slug).description,
                slug
            ).not.toMatch(/разом із|ще \+/);
    });
});

describe('summons of the heroes pack', () => {
    it('has 4 elemental summon spells pointing at scaling neutral units', () => {
        const summons = spells.filter(({ name }) =>
            name.startsWith('Прикликання елементаля')
        );

        expect(summons).toHaveLength(4);

        for (const { slug, level, definition } of summons) {
            const summon = definition.effects.find((e) => e.kind === 'summon');

            if (summon?.kind !== 'summon' || !summon.unitId)
                throw new Error(slug);

            const unit = HEROES.bySlug('units', summon.unitId);

            expect(unit.raceId, slug).toBeUndefined();
            expect(unit.levelScaling, slug).toBeDefined();
            expect(level, slug).toBe(3);
        }
    });

    it('«Призив Фенікса» summons the scaling Phoenix that is reborn once at half HP', () => {
        const spell = packSpell('call-of-the-beast');

        expect(spell.name).toBe('Призив Фенікса');
        expect(spell.level).toBe(5);
        expect(spell.definition.effects).toEqual([
            { kind: 'summon', unitId: 'neutral-phoenix' },
        ]);

        const phoenix = HEROES.bySlug('units', 'neutral-phoenix');

        expect(phoenix.raceId).toBeUndefined();
        expect(phoenix).toMatchObject({
            name: 'Фенікс',
            level: 7,
            levelScaling: {
                hpPerLevel: 10,
                damagePerLevel: 1,
                attackPerTwoLevels: 1,
            },
        });

        const abilities = packAbilities('units', 'neutral-phoenix');

        expect(abilities.map(({ name }) => name)).toContain('Літає');

        const rebirth = abilities.find(
            (a) => a.trigger.event === 'lethalDamage'
        );

        expect(rebirth?.limits).toEqual({ perBattle: 1 });
        expect(rebirth?.effects).toEqual([
            {
                kind: 'heal',
                amount: { percentOf: 'maxHp', value: 50 },
                revive: true,
                target: 'self',
            },
        ]);
    });
});

describe('spell map templates and ranges', () => {
    it('has at least 48 spells in 4 schools', () => {
        expect(spells.length).toBeGreaterThanOrEqual(48);
        expect(
            [...new Set(spells.map((s) => s.groupId))].filter(Boolean).sort()
        ).toEqual(['chaos', 'darkness', 'light', 'nature']);
    });

    it('опис template-заклинання відповідає шаблону: розмір і дальність у футах, союзники в зоні, режим без карти', () => {
        const templates = spells.flatMap(({ slug, description, definition }) =>
            definition.targeting.kind === 'template'
                ? [{ slug, description, t: definition.targeting }]
                : []
        );

        expect(templates.length).toBeGreaterThanOrEqual(8);

        for (const { slug, description, t } of templates) {
            expect(description, slug).not.toMatch(
                /^(До \d+ ворогів|Усі вороги)/
            );
            expect(description, slug).toContain(`${t.size} фт`);
            expect(description, slug).toContain('включно із союзниками');
            expect(description, slug).toContain(
                `Без карти — до ${t.maxTargets} ворогів на вибір`
            );

            if (t.range)
                expect(description, slug).toContain(`у межах ${t.range} фт`);
        }
    });

    it('every template has a size up to 120 ft and zone only on templates', () => {
        for (const { slug, definition } of spells) {
            const t = definition.targeting;

            if (t.kind === 'template')
                expect(t.size, slug).toBeLessThanOrEqual(120);
            else expect('zone' in t, slug).toBe(false);
        }
    });

    it.each([
        ['fireball', 'circle', 10, 120],
        ['circle-of-winter', 'circle', 10, 60],
        ['wasp-swarm', 'circle', 5, 60],
        ['stone-spikes', 'cross', 5, 60],
        ['entangle', 'cube', 15, 60],
        ['meteor-shower', 'circle', 20, 120],
        ['earthquake', 'circle', 20, 60],
    ] as const)('%s is a %s template of %i ft', (slug, shape, size, range) => {
        expect(targetingOf(slug)).toMatchObject({
            kind: 'template',
            shape,
            size,
            range,
        });
    });

    it('circle of winter is a ring: hollow circle, its description says so', () => {
        expect(targetingOf('circle-of-winter')).toMatchObject({ hollow: true });
        expect(HEROES.bySlug('spells', 'circle-of-winter').description).toContain(
            'центральна клітинка не вражається'
        );
    });

    it('fire wall is a 30 ft line with a 3-round hazard and immediate fire damage', () => {
        const { targeting, effects } = packSpell('fire-wall').definition;

        expect(targeting).toMatchObject({
            kind: 'template',
            shape: 'line',
            size: 30,
            zone: { rounds: 3 },
        });
        expect(effects).toEqual([
            expect.objectContaining({ kind: 'dealDamage', damageType: 'fire' }),
        ]);
    });

    it('chain lightning is a chain of 4 enemies with range 60', () => {
        expect(targetingOf('chain-lightning')).toMatchObject({
            kind: 'area',
            side: 'enemy',
            maxTargets: 4,
            range: 60,
            chain: true,
        });
    });

    it.each([
        ['eldritch-arrow', 120],
        ['lightning-bolt', 120],
        ['divine-retribution', 120],
        ['weakness', 60],
        ['blindness', 60],
        ['thorny-vines', 60],
        ['haste', 60],
        ['resurrection', 60],
    ] as const)('%s has range %i', (slug, range) => {
        expect(targetingOf(slug)).toMatchObject({ range });
    });

    it.each([
        'word-of-light',
        'curse-of-the-netherworld',
        'nature-storm',
        'armageddon',
        'healing-wave',
        'forest-rebirth',
    ])('%s stays global', (slug) => {
        expect(targetingOf(slug)).not.toHaveProperty('range');
        expect([
            'allEnemies',
            'everyone',
            'allAllies',
            'allAlliesDead',
        ]).toContain(targetingOf(slug).kind);
    });
});
