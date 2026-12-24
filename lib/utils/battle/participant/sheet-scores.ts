import {
    ABILITY_KEYS,
    type AbilityKey,
    isAbilityKey,
} from '@/lib/constants/abilities';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type {
    CharacterPartRow,
    ParticipantPart,
} from '@/lib/utils/rules/systems/types';

const perAbility = (read: (key: AbilityKey) => number) =>
    Object.fromEntries(
        ABILITY_KEYS.map((key) => [key, read(key)])
    ) as Record<AbilityKey, number>;

/** Level, scores and armour class of the sheet columns; only a base that lists this part has them on its heroes in battle */
export const sheetScores: ParticipantPart<CharacterPartRow> = (
    p,
    { row, rules }
) => ({
    ...p,
    abilities: {
        ...p.abilities,
        ...perAbility((key) => row[key]),
        level: row.level,
        modifiers: perAbility((key) => getAbilityModifier(row[key])),
        proficiencyBonus:
            ruleSystemOf(rules).progression.proficiency?.(row.level, rules) ??
            0,
        ...(isAbilityKey(row.primaryAbility) && {
            primaryAbility: row.primaryAbility,
        }),
    },
    combatStats: { ...p.combatStats, armorClass: row.armorClass },
});
