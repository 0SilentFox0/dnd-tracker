import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { ALIGNMENTS } from '@/lib/constants/characters/alignment';
import { HERO_KINDS } from '@/lib/constants/characters/hero-kinds';
import type { RollStep } from '@/lib/hooks/systems-kit';
import type { Locale } from '@/lib/utils/battle/kit';
import {
    archetypeClasses,
    generateName,
    pick,
} from '@/lib/utils/systems-kit/hero-generate';
import {
    type AbilityScores,
    ARCHETYPE_PRIMARY,
    recommendedScores,
    STANDARD_ARRAY,
} from '@/systems/d20/rules/hero/ability-methods';
import { generateCharacter } from '@/systems/d20/rules/hero/generate-character';
import type { GameClassData } from '@/systems/d20/types/classes';
import type { DraftInput } from '@/types/characters';

export type RollKey =
    | 'race'
    | 'avatar'
    | 'archetype'
    | 'class'
    | 'alignment'
    | 'name'
    | 'background'
    | AbilityKey;

export const emptyDraft = (locale: Locale): DraftInput => ({
    name: '',
    race: '',
    class: archetypeClasses(locale).warrior,
    archetype: 'warrior',
    method: 'standard',
    ...recommendedScores(ARCHETYPE_PRIMARY.warrior),
    goals: [],
});

export const scoresOf = (v: DraftInput): AbilityScores =>
    Object.fromEntries(ABILITY_KEYS.map((k) => [k, v[k]])) as AbilityScores;

export const scoreSteps = (scores: AbilityScores): Array<RollStep<RollKey>> =>
    ABILITY_KEYS.map((key) => ({
        key,
        pool: () => pick(Math.random, STANDARD_ARRAY),
        final: scores[key],
    }));

export const backgroundStep = (background: string): RollStep<RollKey> => ({
    key: 'background',
    pool: () => '',
    final: background,
});

export const avatarStep = (url: string, pool: string[]): RollStep<RollKey> => ({
    key: 'avatar',
    pool: () => pick(Math.random, pool),
    final: url,
});

export const nameStep = (
    name: string,
    race: string,
    locale: Locale
): RollStep<RollKey> => ({
    key: 'name',
    pool: () => generateName(race, Math.random, locale),
    final: name,
});

type GeneratedHero = ReturnType<typeof generateCharacter>;

export const heroValues = ({ scores, ...hero }: GeneratedHero) => ({
    ...hero,
    classId: hero.classId,
    ...scores,
});

interface HeroStepSources {
    raceNames: string[];
    /** null: the hero picks an archetype, not a campaign class */
    classes: GameClassData[] | null;
    locale: Locale;
    archetypeName: (archetype: GeneratedHero['archetype']) => string;
    portrait?: { url: string; pool: string[] };
}

export const heroSteps = (
    hero: GeneratedHero,
    { raceNames, classes, locale, archetypeName, portrait }: HeroStepSources
): Array<RollStep<RollKey>> => [
    {
        key: 'race',
        pool: () =>
            raceNames.length ? pick(Math.random, raceNames) : hero.race,
        final: hero.race,
    },
    ...(portrait ? [avatarStep(portrait.url, portrait.pool)] : []),
    ...(classes
        ? []
        : [
              {
                  key: 'archetype' as const,
                  pool: () => archetypeName(pick(Math.random, HERO_KINDS)),
                  final: archetypeName(hero.archetype),
              },
          ]),
    {
        key: 'class',
        pool: () =>
            classes
                ? pick(Math.random, classes).name
                : archetypeClasses(locale)[pick(Math.random, HERO_KINDS)],
        final: hero.class,
    },
    {
        key: 'alignment',
        pool: () => pick(Math.random, ALIGNMENTS),
        final: hero.alignment,
    },
    nameStep(hero.name, hero.race, locale),
    ...scoreSteps(hero.scores),
    backgroundStep(hero.background),
];
