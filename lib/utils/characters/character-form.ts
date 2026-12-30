import { ABILITY_KEYS } from '@/lib/constants/abilities';
import {
    CharacterType,
    type CharacterTypeValue,
    clampHeroInitiative,
    HERO_INITIATIVE_BOUNDS,
} from '@/lib/constants/characters';
import { backgroundFields } from '@/lib/utils/characters/picks';
import { type SkillLevel } from '@/lib/utils/characters/skills';
import { changedFields } from '@/lib/utils/common/records/changed-fields';
import type { HeroFormRules } from '@/lib/utils/rules/systems/types';
import type { Character, CharacterFormData } from '@/types/characters';
import type { SpellSlotProgression } from '@/types/content/races';

interface SlotDefaults {
    raceProgression?: SpellSlotProgression[];
    /** Table of a hero without stored slots; a system without a hero build has none */
    slots?: HeroFormRules['slots'];
}

export function characterToFormData(
    character: Partial<Character>,
    defaults: SlotDefaults = {}
): CharacterFormData {
    return {
        characteristics: character.characteristics,
        systemBaseline: character.characteristics ?? null,
        basicInfo: {
            name: character.name || '',
            type:
                (character.type as CharacterTypeValue) || CharacterType.PLAYER,
            controlledBy: character.controlledBy || '',
            level: character.level || 1,
            class: character.class || '',
            subclass: character.subclass,
            ...(character.classes?.length && { classes: character.classes }),
            archetype: character.archetype ?? '',
            race: character.race || '',
            subrace: character.subrace,
            alignment: character.alignment,
            background: character.background,
            avatar: character.avatar,
        },
        abilityScores: {
            strength: character.strength || 10,
            dexterity: character.dexterity || 10,
            constitution: character.constitution || 10,
            intelligence: character.intelligence || 10,
            wisdom: character.wisdom || 10,
            charisma: character.charisma || 10,
            primaryAbility: character.primaryAbility ?? null,
        },
        combatStats: {
            armorClass: character.armorClass ?? 10,
            initiative: clampHeroInitiative(character.initiative, {
                heroMin: HERO_INITIATIVE_BOUNDS.MIN,
                heroMax: HERO_INITIATIVE_BOUNDS.MAX,
            }),
            speed: character.speed ?? 30,
            minTargets: character.minTargets || 1,
            maxTargets: character.maxTargets || 1,
        },
        skills: {
            savingThrows:
                (character.savingThrows as Record<string, boolean>) || {},
            skills: (character.skills as Record<string, SkillLevel>) || {},
        },
        spellcasting: {
            spellcastingAbility: character.spellcastingAbility ?? undefined,
            spellSlots: (() => {
                const raw = character.spellSlots as
                    | Record<string, { max: number; current: number }>
                    | undefined;

                if (raw && Object.keys(raw).length > 0) return raw;

                return (
                    defaults.slots?.(
                        character.level || 1,
                        defaults.raceProgression
                    ) ?? {}
                );
            })(),
            knownSpells: (character.knownSpells as string[]) || [],
        },
        roleplay: {
            languages: (character.languages as string[]) || [],
            proficiencies:
                (character.proficiencies as Record<string, string[]>) || {},
            immunities: (character.immunities as string[]) || [],
        },
        abilities: {
            personalSkillId:
                (character as { personalSkillId?: string | null })
                    .personalSkillId ?? '',
        },
        ...(character.backgroundId ||
        (character.raceChoices &&
            Object.keys(character.raceChoices).length > 0) ||
        (character.feats?.length ?? 0) > 0
            ? {
                  choices: {
                      ...backgroundFields(character),
                      raceChoices: character.raceChoices ?? {},
                      feats: character.feats ?? [],
                  },
              }
            : {}),
    };
}

export function mergeLevelUpIntoForm(
    prev: CharacterFormData,
    updated: Partial<Character>,
    defaults?: SlotDefaults
): CharacterFormData {
    const next = characterToFormData(updated, defaults);

    return {
        ...prev,
        ...(next.choices && { choices: next.choices }),
        basicInfo: {
            ...prev.basicInfo,
            level: next.basicInfo.level,
            ...(next.basicInfo.classes && {
                classes: next.basicInfo.classes,
                class: next.basicInfo.class,
                subclass: next.basicInfo.subclass,
            }),
        },
        abilityScores: {
            ...prev.abilityScores,
            ...Object.fromEntries(
                ABILITY_KEYS.map((k) => [k, next.abilityScores[k]])
            ),
        },
        spellcasting: {
            ...prev.spellcasting,
            spellSlots: next.spellcasting.spellSlots,
            spellcastingAbility:
                next.spellcasting.spellcastingAbility ??
                prev.spellcasting.spellcastingAbility,
        },
    };
}

/** What the server derives the hero's classes from */
const classFields = (info: CharacterFormData['basicInfo']) => ({
    level: info.level,
    class: info.class,
    subclass: info.subclass,
    ...(info.classes && { classes: info.classes.filter((e) => e.classId) }),
});

export function formDataToCharacter(
    formData: CharacterFormData
): Omit<
    Character,
    | 'id'
    | 'campaignId'
    | 'createdAt'
    | 'updatedAt'
    | 'user'
    | 'inventory'
    | 'goals'
> & {
    systemBaseline?: unknown;
    goals?: CharacterFormData['basicInfo']['goals'];
} {
    return {
        ...(formData.characteristics && {
            characteristics: formData.characteristics,
            systemBaseline: formData.systemBaseline,
        }),
        type: formData.basicInfo.type,
        controlledBy: formData.basicInfo.controlledBy,
        name: formData.basicInfo.name,
        ...classFields(formData.basicInfo),
        archetype: formData.basicInfo.archetype || null,
        race: formData.basicInfo.race,
        subrace: formData.basicInfo.subrace,
        alignment: formData.basicInfo.alignment,
        background: formData.basicInfo.background,
        ...(formData.basicInfo.goals?.length && {
            goals: formData.basicInfo.goals,
        }),
        avatar: formData.basicInfo.avatar,
        strength: formData.abilityScores.strength,
        dexterity: formData.abilityScores.dexterity,
        constitution: formData.abilityScores.constitution,
        intelligence: formData.abilityScores.intelligence,
        wisdom: formData.abilityScores.wisdom,
        charisma: formData.abilityScores.charisma,
        primaryAbility: formData.abilityScores.primaryAbility,
        armorClass: formData.combatStats.armorClass,
        initiative: formData.combatStats.initiative,
        speed: formData.combatStats.speed,
        minTargets: formData.combatStats.minTargets,
        maxTargets: formData.combatStats.maxTargets,
        savingThrows: formData.skills.savingThrows,
        skills: formData.skills.skills,
        spellcastingAbility: formData.spellcasting.spellcastingAbility ?? null,
        spellSlots: formData.spellcasting.spellSlots,
        knownSpells: formData.spellcasting.knownSpells,
        languages: formData.roleplay.languages,
        proficiencies: formData.roleplay.proficiencies,
        immunities: formData.roleplay.immunities,
        personalSkillId: formData.abilities.personalSkillId?.trim() || null,
        ...(formData.choices && {
            ...backgroundFields(formData.choices),
            raceChoices: formData.choices.raceChoices,
            feats: formData.choices.feats,
        }),
    };
}

type CharacterBody = ReturnType<typeof formDataToCharacter>;

/** Fields the server reads together: one of them changed sends all */
const BODY_GROUPS: readonly (readonly string[])[] = [
    ['characteristics', 'systemBaseline'],
    [
        'backgroundId',
        'backgroundChoices',
        'backgroundFeatPicks',
        'raceChoices',
        'feats',
    ],
];

/** Fields of an edit of `next` that are written or given up together */
export const characterBodyGroups = (
    next: CharacterFormData
): readonly (readonly string[])[] => [
    Object.keys(classFields(next.basicInfo)),
    ...BODY_GROUPS,
];

/** The body of an edit: untouched fields stay out, so a stale form cannot undo writes made meanwhile */
export function changedCharacterFields(
    seed: CharacterFormData,
    next: CharacterFormData
): Partial<CharacterBody> {
    const before: Record<string, unknown> = formDataToCharacter(seed);

    const after: Record<string, unknown> = formDataToCharacter(next);

    const changed = new Set(Object.keys(changedFields(before, after)));

    for (const group of characterBodyGroups(next))
        if (group.some((k) => changed.has(k)))
            for (const k of group) if (k in after) changed.add(k);

    return Object.fromEntries([...changed].map((k) => [k, after[k]]));
}
