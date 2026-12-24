import { describe, expect, it } from 'vitest';

import {
    CHAIN_MAIL,
    HERO_LIBRARY,
    HERO_RACES,
    HEROES,
    type HeroKey,
} from '../fixtures/heroes';

import { ParticipantSide } from '@/lib/constants/battle';
import { createBattleParticipantFromCharacter } from '@/lib/server/battles/participant/from-character';
import { systemServerOf } from '@/lib/server/systems/registry';
import { collectCharacterAbilities } from '@/lib/utils/abilities/build/collect';
import { hashJson } from '@/lib/utils/battle/store/stable-json';
import type { CampaignSpellContext } from '@/lib/utils/battle/types/participant';
import { characterBaseHp } from '@/lib/utils/characters/hero-hp';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { composition } from '@/lib/utils/rules/systems/catalog';

const keys = Object.keys(HEROES) as HeroKey[];

const PENALTY = `artifact:${CHAIN_MAIL.id}:armor-penalties`;

const setup = (key: HeroKey) => {
    const { row, rules } = HEROES[key];

    const context = {
        ext: {},
        spells: [],
        allSkills: [],
        racesByName: HERO_RACES,
        campaign: { maxLevel: 20 },
        skillsById: {},
        artifactsById: { [CHAIN_MAIL.id]: CHAIN_MAIL },
        rules,
        ...HERO_LIBRARY,
    } as unknown as CampaignSpellContext;

    const race = context.racesByName[row.race];

    return { character: row as never, rules, context, race };
};

const participantOf = (key: HeroKey) => {
    const { character, context } = setup(key);

    return createBattleParticipantFromCharacter(
        character,
        'b1',
        ParticipantSide.ALLY,
        undefined,
        context
    );
};

const heroBuildOf = (rules: Ruleset) => {
    const { heroBuild } = ruleSystemOf(rules);

    const { hero } = systemServerOf(rules);

    if (!heroBuild || !hero) throw new Error('d20 lost its hero build');

    return { ...heroBuild, ...hero };
};

const buildOf = async (key: HeroKey) => {
    const { character, rules, context, race } = setup(key);

    const { loadBuildRefs, resolve } = heroBuildOf(rules);

    const refs = await loadBuildRefs({
        character,
        race,
        rules,
        context,
    });

    return resolve({ character, race, refs, rules });
};

describe('hero build golden', () => {
    it('the participants of the recorded heroes do not change', async () => {
        const golden: Record<string, unknown> = {};

        for (const key of keys) {
            const p = await participantOf(key);

            const { spellSlots, grants, ...spellcasting } = p.spellcasting;

            golden[key] = {
                saves: p.abilities.saveProficiencies ?? [],
                slots: spellSlots,
                spellcasting,
                spellGrants: grants ?? [],
                pools: p.battleData.pools ?? {},
                abilities: p.battleData.resolvedAbilities.map((a) => a.key),
                armour: {
                    armorClass: p.combatStats.armorClass,
                    speed: p.combatStats.speed,
                },
                maxHp: p.combatStats.maxHp,
                hash: hashJson({
                    ...p,
                    basicInfo: { ...p.basicInfo, id: 'x' },
                }),
            };
        }

        await expect(
            `${JSON.stringify(golden, null, 4)}\n`
        ).toMatchFileSnapshot('../fixtures/hero-build.json');
    });

    it.each(keys)('%s: the build gives what the participant has', async (key) => {
        const { character, rules, context, race } = setup(key);

        const p = await participantOf(key);

        const build = await buildOf(key);

        expect(build.saves).toEqual(p.abilities.saveProficiencies ?? []);
        expect(build.slots).toEqual(p.spellcasting.spellSlots);
        expect(build.spellcastingAbility).toEqual(
            p.spellcasting.spellcastingAbility
        );
        expect(build.spellGrants).toEqual(p.spellcasting.grants ?? []);
        expect(build.pools).toEqual(p.battleData.pools ?? {});
        expect(
            characterBaseHp(character, { entries: [...build.classes], rules })
                .total
        ).toBe(p.combatStats.maxHp);

        const worn = p.battleData.equippedArtifacts?.length
            ? Object.values(context.artifactsById ?? {})
            : [];

        expect(
            collectCharacterAbilities(
                {
                    skills: [],
                    race,
                    artifacts: worn,
                    completedSets: [],
                    choiceGroups: build.abilityGroups,
                },
                composition(rules.system)
            )
        ).toEqual(
            p.battleData.resolvedAbilities.filter((a) => a.key !== PENALTY)
        );
    });

    it('only a hero with classes takes its armour class from the armour', async () => {
        for (const key of keys) {
            const { finalize, classes } = await buildOf(key);

            expect(!!finalize, key).toBe(classes.length > 0);
        }

        const p = await participantOf('oneClass');

        const { finalize } = await buildOf('oneClass');

        const bare = {
            ...p,
            combatStats: { ...p.combatStats, armorClass: 0, speed: 30 },
            battleData: {
                ...p.battleData,
                resolvedAbilities: p.battleData.resolvedAbilities.filter(
                    (a) => a.key !== PENALTY
                ),
            },
        };

        expect(finalize?.(bare)).toEqual(p);
    });

    it('a build names the owners of its picks', async () => {
        const paths = async (key: HeroKey) =>
            (await buildOf(key)).owners.map((o) => o.path);

        expect(await paths('subclassAndFeats')).toEqual([
            'backgroundChoices',
            'backgroundFeatPicks',
            'classes.cls-fighter',
            'feats.0',
        ]);
        expect(await paths('lostClass')).toEqual(['raceChoices']);
        expect(await paths('withoutClasses')).toEqual([]);
    });

    it('owners are walked in order: race, background, its feat, classes, feats', () => {
        const { rules } = HEROES.subclassAndFeats;

        const owners = heroBuildOf(rules).choiceOwners(
            {
                raceChoices: {},
                backgroundId: 'bg-sage',
                classes: [{ classId: 'cls-fighter', level: 4 }],
                feats: [{ id: 'f-alert', source: 'dm' }],
            },
            { ...HERO_LIBRARY, race: null },
            { level: 4 }
        );

        expect(owners.map((o) => o.path)).toEqual([
            'backgroundChoices',
            'backgroundFeatPicks',
            'classes.cls-fighter',
            'feats.0',
        ]);
    });
});
