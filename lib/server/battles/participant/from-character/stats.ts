import {
    battleDataOf,
    type BuildRefs,
    type ResolvedClasses,
} from './resources';
import type { characterSpellcasting } from './spells';

import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import {
    CombatStatus,
    type ParticipantSide,
    ParticipantSourceType,
} from '@/lib/constants/battle';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import { damageModelStamp } from '@/lib/utils/battle/participant/damage-model';
import { proficiencyOf } from '@/lib/utils/battle/saves/access';
import type { CharacterFromPrisma } from '@/lib/utils/battle/types/participant';
import { classSaves } from '@/lib/utils/characters/classes';
import { characterBaseHp } from '@/lib/utils/characters/hero-hp';
import {
    proficientSkills,
    readSkillLevels,
} from '@/lib/utils/characters/skills';
import { halfProficiencyOf } from '@/lib/utils/characters/skills/half';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import { isRecord } from '@/lib/utils/common/is-record';
import { type Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { systemSlotOf } from '@/lib/utils/rules/systems/slot';
import {
    readStoredColumn,
    STORED_COLUMN,
} from '@/lib/utils/rules/systems/stored-columns';
import type { BattleParticipant } from '@/types/battle';

type Character = CharacterFromPrisma;

function characterProficiencies(
    character: Character,
    resolvedClasses: ResolvedClasses,
    rules: Ruleset
) {
    const rawSaves = character.savingThrows;

    const saveProficiencies = resolvedClasses
        ? classSaves(resolvedClasses, rawSaves)
        : rawSaves && typeof rawSaves === 'object' && !Array.isArray(rawSaves)
          ? ABILITY_KEYS.filter(
                (k) => (rawSaves as Record<string, unknown>)[k] === true
            )
          : [];

    const classProficiency = resolvedClasses
        ? proficiencyOf(rules).fromClasses(resolvedClasses.map((e) => e.class))
        : undefined;

    const rawSkills = character.skills;

    const dndSkillProficiencies = proficientSkills(rawSkills);

    const skillLevels = Object.fromEntries(
        Object.entries(readSkillLevels(rawSkills)).filter(
            ([, level]) => level === 0.5 || level === 2
        )
    ) as NonNullable<BattleParticipant['abilities']['skillLevels']>;

    const half = halfProficiencyOf(rules, resolvedClasses ?? []);

    return {
        saveProficiencies,
        classProficiency,
        dndSkillProficiencies,
        skillLevels,
        half,
    };
}

type RuleSystem = ReturnType<typeof ruleSystemOf>;

function participantAbilities(a: {
    character: Character;
    rules: Ruleset;
    race: BuildRefs['race'];
    resolvedClasses: ResolvedClasses;
    baseStats:
        | ReturnType<NonNullable<RuleSystem['combat']['baseStats']>>
        | undefined;
    equipmentGear:
        | ReturnType<NonNullable<RuleSystem['equipment']>['armourAp']>
        | undefined;
    primaryAbility: AbilityKey | undefined;
    proficiencyBonus: number;
    classProficiency:
        | ReturnType<ReturnType<typeof proficiencyOf>['fromClasses']>
        | undefined;
    saveProficiencies: AbilityKey[];
    dndSkillProficiencies: NonNullable<
        BattleParticipant['abilities']['skillProficiencies']
    >;
    skillLevels: NonNullable<BattleParticipant['abilities']['skillLevels']>;
    half: boolean;
}): BattleParticipant['abilities'] {
    const {
        character,
        rules,
        race,
        resolvedClasses,
        baseStats,
        equipmentGear,
        primaryAbility,
        proficiencyBonus,
        classProficiency,
        saveProficiencies,
        dndSkillProficiencies,
        skillLevels,
        half,
    } = a;

    const modifiers = {
        strength: getAbilityModifier(character.strength),
        dexterity: getAbilityModifier(character.dexterity),
        constitution: getAbilityModifier(character.constitution),
        intelligence: getAbilityModifier(character.intelligence),
        wisdom: getAbilityModifier(character.wisdom),
        charisma: getAbilityModifier(character.charisma),
    };

    return {
        level: character.level,
        initiative: baseStats?.initiative ?? character.initiative,
        baseInitiative: baseStats?.initiative ?? character.initiative,
        strength: character.strength,
        dexterity: character.dexterity,
        constitution: character.constitution,
        intelligence: character.intelligence,
        wisdom: character.wisdom,
        charisma: character.charisma,
        modifiers,
        proficiencyBonus,
        race: character.race,
        creatureType:
            isRecord(race?.passiveAbility) &&
            typeof race.passiveAbility.creatureType === 'string'
                ? race.passiveAbility.creatureType.trim().toLowerCase()
                : 'humanoid',
        raceId: (race as { id?: string } | null)?.id,
        ...(resolvedClasses && damageModelStamp(rules)),
        ...systemSlotOf(
            ruleSystemOf(rules).combat.participantFields?.(
                character,
                equipmentGear,
                rules
            )
        ),
        primaryAbility,
        ...(classProficiency && { proficiencies: classProficiency }),
        ...(saveProficiencies.length && { saveProficiencies }),
        ...(dndSkillProficiencies.length && {
            skillProficiencies: dndSkillProficiencies,
        }),
        ...(Object.keys(skillLevels).length > 0 && { skillLevels }),
        ...(half && { halfProficiency: true }),
    };
}

function basicInfoOf(
    character: CharacterFromPrisma,
    battleId: string,
    side: ParticipantSide,
    instanceNumber?: number
): BattleParticipant['basicInfo'] {
    return {
        id: `${character.id}-${instanceNumber || 0}-${Date.now()}`,
        battleId,
        sourceId: character.id,
        sourceType: ParticipantSourceType.CHARACTER,
        instanceNumber: instanceNumber || undefined,
        instanceId: instanceNumber
            ? `${character.id}-${instanceNumber - 1}`
            : undefined,
        name: character.name,
        avatar: character.avatar || undefined,
        side,
        controlledBy: character.controlledBy || CONTROLLED_BY_DM,
    };
}

function combatStatsOf(
    character: CharacterFromPrisma,
    baseStats: { speed?: number } | undefined,
    computedMaxHp: number,
    rules: Ruleset
): BattleParticipant['combatStats'] {
    return {
        maxHp: computedMaxHp,
        currentHp: computedMaxHp,
        tempHp: 0,
        armorClass: character.armorClass,
        speed: baseStats?.speed ?? character.speed,
        morale:
            readStoredColumn(
                rules,
                character,
                STORED_COLUMN.morale,
                'number'
            ) ?? 0,
        status: computedMaxHp <= 0 ? CombatStatus.DEAD : CombatStatus.ACTIVE,
        minTargets: character.minTargets ?? 1,
        maxTargets: character.maxTargets ?? 1,
    };
}

export function assembleParticipant(a: {
    character: Character;
    rules: Ruleset;
    refs: BuildRefs;
    spell: Awaited<ReturnType<typeof characterSpellcasting>>;
    equipmentGear: Parameters<typeof participantAbilities>[0]['equipmentGear'];
    choiceGroups: Parameters<typeof battleDataOf>[0]['choiceGroups'];
    proficiencyBonus: number;
    battleId: string;
    side: ParticipantSide;
    instanceNumber?: number;
    gameMinutes?: number;
}): BattleParticipant {
    const { character, rules, refs, spell, equipmentGear, proficiencyBonus } =
        a;

    const { resolvedClasses } = refs;

    const primaryAbility = (ABILITY_KEYS as readonly string[]).includes(
        character.primaryAbility ?? ''
    )
        ? (character.primaryAbility as AbilityKey)
        : undefined;

    const {
        saveProficiencies,
        classProficiency,
        dndSkillProficiencies,
        skillLevels,
        half,
    } = characterProficiencies(character, resolvedClasses, rules);

    const computedMaxHp = characterBaseHp(character, {
        entries: resolvedClasses,
        rules,
        characteristics: character.characteristics,
    }).total;

    const baseStats = ruleSystemOf(rules).combat.baseStats?.(
        character,
        equipmentGear
    );

    return {
        basicInfo: basicInfoOf(character, a.battleId, a.side, a.instanceNumber),
        abilities: participantAbilities({
            character,
            rules,
            race: refs.race,
            resolvedClasses,
            baseStats,
            equipmentGear,
            primaryAbility,
            proficiencyBonus,
            classProficiency,
            saveProficiencies,
            dndSkillProficiencies,
            skillLevels,
            half,
        }),
        combatStats: combatStatsOf(character, baseStats, computedMaxHp, rules),
        spellcasting: spell.spellcasting,
        battleData: battleDataOf({
            character,
            refs,
            rules,
            choiceGroups: a.choiceGroups,
            schoolMastery: spell.schoolMastery,
            grantPools: spell.grantPools,
            gameMinutes: a.gameMinutes,
        }),
        actionFlags: {
            hasUsedAction: false,
            hasUsedBonusAction: false,
            hasUsedReaction: false,
            hasExtraTurn: false,
        },
    };
}
