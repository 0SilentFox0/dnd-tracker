import { ABILITY_SCORES } from '@/lib/constants/abilities';
import type { RacePassiveAbility, StatModifier } from '@/types/content/races';

type PassiveText = Exclude<
    keyof RacePassiveAbility,
    'description' | 'statImprovements' | 'statModifiers'
>;

const PASSIVE_TEXTS = Object.keys({
    creatureType: true,
    name: true,
    icon: true,
    appearanceDescription: true,
} satisfies Record<PassiveText, true>) as PassiveText[];

export function normalizePassiveAbility(race: {
    passiveAbility?: unknown;
}): RacePassiveAbility | null {
    const passive = race.passiveAbility;

    if (!passive) return null;

    if (typeof passive === 'string')
        return {
            description: passive,
            statImprovements: undefined,
            statModifiers: undefined,
        };

    if (typeof passive !== 'object') return null;

    const obj = passive as Record<string, unknown>;

    const mods = obj.statModifiers;

    return {
        ...Object.fromEntries(
            PASSIVE_TEXTS.flatMap((key) =>
                typeof obj[key] === 'string' && obj[key] !== ''
                    ? [[key, obj[key]]]
                    : []
            )
        ),
        description: String(obj.description || ''),
        statImprovements:
            'statImprovements' in obj
                ? String(obj.statImprovements || '')
                : undefined,
        statModifiers:
            mods && typeof mods === 'object' && !Array.isArray(mods)
                ? (mods as Record<string, StatModifier>)
                : undefined,
    };
}

export function modifiedAbilityScores(passive: RacePassiveAbility | null) {
    return ABILITY_SCORES.filter((ability) => {
        const modifiers = passive?.statModifiers?.[ability.key];

        return (
            modifiers &&
            (modifiers.bonus || modifiers.nonNegative || modifiers.alwaysZero)
        );
    });
}
