import {
    type AbilityScores,
    ARCHETYPE_PRIMARY,
    assignByPriority,
    assignStandardArray,
    classPrimaryAbilities,
} from './ability-methods';

import { type AbilityKey } from '@/lib/constants/abilities';
import type { GoalKind } from '@/lib/constants/characters';
import { ALIGNMENTS } from '@/lib/constants/characters/alignment';
import {
    HERO_KINDS,
    type HeroKind,
} from '@/lib/constants/characters/hero-kinds';
import type { Locale } from '@/lib/utils/battle/kit';
import { mulberry32, pick } from '@/lib/utils/common/rng';
import {
    archetypeClasses,
    generateBackstory,
    generateName,
} from '@/lib/utils/systems-kit/hero-generate';
import type { GameClassData } from '@/systems/d20/types/classes';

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
