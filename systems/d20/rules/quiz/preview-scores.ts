import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import type { PreviewScore } from '@/types/characters/quiz';

export const previewScores = (
    values: Record<AbilityKey, number>
): PreviewScore[] =>
    ABILITY_KEYS.map((key) => ({
        key,
        labelKey: `gameTerms.abilities.${key}.short`,
        value: values[key],
        mod: getAbilityModifier(values[key]),
    }));
