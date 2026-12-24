import type { RuleSystemDefinition } from './types';

import {
    CHARACTER_SYSTEM_COLUMNS,
    type CharacterSystemColumn,
    STAT_COLUMNS,
} from '@/lib/constants/stat-columns';

export const statColumnsOf = (
    def: RuleSystemDefinition
): ReadonlySet<CharacterSystemColumn> =>
    new Set((def.stats?.columns ?? []).flatMap((part) => part.owns));

export const foreignColumnsOf = (
    def: RuleSystemDefinition
): CharacterSystemColumn[] => {
    const owned = statColumnsOf(def);

    return CHARACTER_SYSTEM_COLUMNS.filter((column) => !owned.has(column));
};

/** Create-time values of the columns nothing in the composition owns, the defaults of the table: no rule reads them */
export const statColumnFillOf = (
    def: RuleSystemDefinition
): Partial<Record<CharacterSystemColumn, unknown>> => {
    const neutral: Partial<Record<CharacterSystemColumn, unknown>> = {
        ...Object.fromEntries(STAT_COLUMNS.map((column) => [column, 10])),
        level: 1,
        armorClass: 10,
        archetype: null,
        class: '',
        classes: [],
        initiative: 0,
        speed: 30,
    };

    const owned = statColumnsOf(def);

    return Object.fromEntries(
        Object.entries(neutral).filter(
            ([column]) => !owned.has(column as CharacterSystemColumn)
        )
    );
};
