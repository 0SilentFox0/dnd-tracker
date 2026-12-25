import type { Ability } from '@/lib/utils/abilities/schema';
import { normalizePassiveAbility } from '@/lib/utils/races/race-summary';
import type { Choice } from '@/types/choices';
import type { RaceFormData, SpellSlotProgression } from '@/types/races';

export function getInitialRaceFormData(race: {
    name: string;
    icon?: string | null;
    color?: string | null;
    availableSkills: unknown;
    disabledSkills?: string[];
    passiveAbility?: unknown;
    spellSlotProgression?: unknown;
    abilities?: Ability[];
    choices?: Choice[];
}): RaceFormData {
    const passive = normalizePassiveAbility(race);

    const progression = Array.isArray(race.spellSlotProgression)
        ? (race.spellSlotProgression as SpellSlotProgression[])
        : [];

    return {
        name: race.name,
        icon: race.icon ?? '',
        color: race.color ?? '',
        availableSkills: Array.isArray(race.availableSkills)
            ? race.availableSkills
            : [],
        disabledSkills: race.disabledSkills ?? [],
        passiveAbility: {
            ...passive,
            description: passive?.description ?? '',
            statImprovements: passive?.statImprovements ?? '',
            statModifiers: passive?.statModifiers ?? {},
        },
        ...(progression.length > 0 && { spellSlotProgression: progression }),
        abilities: race.abilities ?? [],
        ...(race.choices?.length && { choices: race.choices }),
    };
}

export const buildRacePayload = (form: RaceFormData): RaceFormData => ({
    ...form,
    passiveAbility: {
        ...form.passiveAbility,
        description: form.passiveAbility?.description || '',
        statImprovements: form.passiveAbility?.statImprovements || '',
        statModifiers: form.passiveAbility?.statModifiers || {},
    },
});
