import {
    type AbilityScores,
    ARCHETYPE_PRIMARY,
    assignByPriority,
    assignStandardArray,
    classPrimaryAbilities,
} from './abilities';
import { archetypeClasses } from './archetype-class';
import { generateBackstory } from './backstory';
import { generateName } from './names';

import { type AbilityKey } from '@/lib/constants/abilities';
import { ALIGNMENTS } from '@/lib/constants/alignment';
import type { GoalKind } from '@/lib/constants/characters';
import { HERO_KINDS, type HeroKind } from '@/lib/constants/hero-kinds';
import type { Locale } from '@/lib/i18n/config';
import { mulberry32, pick } from '@/lib/utils/common/rng';
import type { GameClassData } from '@/types/classes';

export type GeneratorClass = Pick<
    GameClassData,
    'id' | 'name' | 'spellcastingAbility' | 'savingThrows'
>;

export interface GeneratedCharacter {
    name: string;
    race: string;
    archetype: HeroKind;
    class: string;
    classId?: string;
    alignment: string;
    method: 'standard';
    scores: AbilityScores;
    primaryAbility: AbilityKey;
    background: string;
    goals: Array<{ text: string; kind: GoalKind }>;
}

export const GENERATOR_POOLS = {
    alignments: ALIGNMENTS,
    archetypes: HERO_KINDS,
} as const;

export function generateCharacter({
    races,
    seed,
    classes = [],
    locale = 'uk',
}: {
    races: string[];
    seed: number;
    classes?: GeneratorClass[];
    locale?: Locale;
}): GeneratedCharacter {
    const rng = mulberry32(seed);

    const race = races.length ? pick(rng, races) : '';

    const archetype = pick(rng, HERO_KINDS);

    const name = generateName(race, rng, locale);

    const cls = classes.length ? pick(rng, classes) : undefined;

    const priority = cls
        ? classPrimaryAbilities(cls)
        : ARCHETYPE_PRIMARY[archetype];

    const scores = cls
        ? assignByPriority(priority, rng)
        : assignStandardArray(archetype, rng);

    const story = generateBackstory(
        { name, raceName: race, archetype },
        rng,
        locale
    );

    return {
        name,
        race,
        archetype,
        class: cls?.name ?? archetypeClasses(locale)[archetype],
        ...(cls && { classId: cls.id }),
        alignment: pick(rng, ALIGNMENTS),
        method: 'standard',
        scores,
        primaryAbility: priority[0] ?? ARCHETYPE_PRIMARY[archetype][0],
        ...story,
    };
}
