import { ABILITY_KEYS } from '@/lib/constants/abilities';
import {
    CHARACTER_SYSTEM_COLUMNS,
    type CharacterSystemColumn,
} from '@/lib/constants/stat-columns';
import { textRef } from '@/lib/utils/battle/kit';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import type {
    StatProfile,
    StatProfileRow,
} from '@/lib/utils/rules/systems/types';

export const D20_STAT_COLUMNS: readonly CharacterSystemColumn[] =
    CHARACTER_SYSTEM_COLUMNS.filter(
        (column) => column !== 'archetype' && column !== 'personalSkillId'
    );

const HIGH_SCORE = 14;

export const d20StatProfile = (row: StatProfileRow): StatProfile => ({
    scores: ABILITY_KEYS.map((key) => {
        const value = row[key] ?? 10;

        return {
            key,
            label: textRef(`gameTerms.abilities.${key}.label`),
            short: textRef(`gameTerms.abilities.${key}.short`),
            value,
            mod: getAbilityModifier(value),
            high: value >= HIGH_SCORE,
        };
    }),
});
