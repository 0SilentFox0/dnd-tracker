import type { Ability, ConversionIssue } from '@/lib/utils/abilities/schema';
import { fromJson } from '@/lib/utils/common/records/json';
import { SYSTEM_CONTENT_COLUMNS as columns } from '@/lib/utils/rules/systems/content-columns';
import type { Race, RaceRow } from '@/types/content/races';

export function toRace(
    row: Omit<RaceRow, 'abilities'> | Race,
    extra: { abilities?: Ability[]; abilityIssues?: ConversionIssue[] } = {}
): Race {
    const passive = row.passiveAbility;

    return {
        id: row.id,
        campaignId: row.campaignId,
        name: row.name,
        icon: row.icon,
        color: row.color,
        ...extra,
        availableSkills: Array.isArray(row.availableSkills)
            ? (row.availableSkills as string[])
            : [],
        disabledSkills: Array.isArray(row.disabledSkills)
            ? (row.disabledSkills as string[])
            : [],
        passiveAbility:
            passive && typeof passive === 'object' && !Array.isArray(passive)
                ? fromJson<Race['passiveAbility']>(passive)
                : null,
        spellSlotProgression: Array.isArray(row.spellSlotProgression)
            ? fromJson<Race['spellSlotProgression']>(row.spellSlotProgression)
            : undefined,
        ...(Array.isArray(row.choices) &&
            row.choices.length > 0 && { choices: columns.choices(row.choices) }),
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    };
}
