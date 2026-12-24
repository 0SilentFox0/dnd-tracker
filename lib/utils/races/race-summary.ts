import { ABILITY_SCORES } from '@/lib/constants/abilities';
import type { RacePassiveAbility, StatModifier } from '@/types/races';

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

    const text = (v: unknown) =>
        typeof v === 'string' && v !== '' ? v : undefined;

    return {
        ...(text(obj.name) && { name: text(obj.name) }),
        ...(text(obj.icon) && { icon: text(obj.icon) }),
        ...(text(obj.appearanceDescription) && {
            appearanceDescription: text(obj.appearanceDescription),
        }),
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
