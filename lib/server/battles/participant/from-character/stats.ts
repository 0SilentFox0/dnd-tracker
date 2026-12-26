import { battleDataOf, type BuildRefs } from './resources';
import type { characterSpellcasting } from './spells';

import type { AbilityKey } from '@/lib/constants/abilities';
import {
    CombatStatus,
    type ParticipantSide,
    ParticipantSourceType,
} from '@/lib/constants/battle';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import { damageModelStamp } from '@/lib/utils/battle/participant/sources/damage-model';
import { proficiencyOf } from '@/lib/utils/battle/saves/access';
import type { CharacterFromPrisma } from '@/lib/utils/battle/types/participant';
import { characterBaseHp } from '@/lib/utils/characters/hero-hp';
import {
    proficientSkills,
    readSkillLevels,
} from '@/lib/utils/characters/skills';
import { halfProficiencyOf } from '@/lib/utils/characters/skills/half';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { type Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { systemSlotOf } from '@/lib/utils/rules/systems/slot';
import type {
    ArmourGear,
    RuleSystemDefinition,
} from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';

type Abilities = BattleParticipant['abilities'];

/** The rest comes from the parts of the system: `sheetScores` */
type BareAbilities = Omit<
    Abilities,
    AbilityKey | 'level' | 'modifiers' | 'proficiencyBonus'
>;

type BareCombatStats = Omit<BattleParticipant['combatStats'], 'armorClass'>;

function trainedIn(
    character: CharacterFromPrisma,
    build: BuildRefs['build'],
    rules: Ruleset
): Partial<Abilities> {
    const classes = build?.classes ?? [];

    const proficiencies =
        classes.length > 0
            ? proficiencyOf(rules).fromClasses(classes.map((e) => e.class))
            : undefined;

    const saves = build?.saves ?? [];

    const skills = proficientSkills(character.skills);

    const skillLevels = Object.fromEntries(
        Object.entries(readSkillLevels(character.skills)).filter(
            ([, level]) => level === 0.5 || level === 2
        )
    ) as NonNullable<Abilities['skillLevels']>;

    return {
        ...(proficiencies && { proficiencies }),
        ...(saves.length > 0 && { saveProficiencies: [...saves] }),
        ...(skills.length > 0 && { skillProficiencies: skills }),
        ...(Object.keys(skillLevels).length > 0 && { skillLevels }),
        ...(halfProficiencyOf(rules, classes) && { halfProficiency: true }),
    };
}

type BaseStats = ReturnType<
    NonNullable<RuleSystemDefinition['combat']['baseStats']>
>;

const creatureTypeOf = (race: BuildRefs['race']): string =>
    isRecord(race?.passiveAbility) &&
    typeof race.passiveAbility.creatureType === 'string'
        ? race.passiveAbility.creatureType.trim().toLowerCase()
        : 'humanoid';

function participantAbilities(a: {
    character: CharacterFromPrisma;
    rules: Ruleset;
    refs: BuildRefs;
    baseStats: BaseStats | undefined;
    equipmentGear: ArmourGear | undefined;
}): BareAbilities {
    const { character, rules, refs, baseStats, equipmentGear } = a;

    const { race, build } = refs;

    const initiative = baseStats?.initiative ?? character.initiative;

    return {
        initiative,
        baseInitiative: initiative,
        race: character.race,
        creatureType: creatureTypeOf(race),
        raceId: race?.id,
        ...(build?.classes.length && damageModelStamp(rules)),
        ...systemSlotOf(
            ruleSystemOf(rules).combat.participantFields?.(
                character,
                equipmentGear,
                rules
            )
        ),
        ...trainedIn(character, build, rules),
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
    computedMaxHp: number
): BareCombatStats {
    return {
        maxHp: computedMaxHp,
        currentHp: computedMaxHp,
        tempHp: 0,
        speed: baseStats?.speed ?? character.speed,
        status: computedMaxHp <= 0 ? CombatStatus.DEAD : CombatStatus.ACTIVE,
        minTargets: character.minTargets ?? 1,
        maxTargets: character.maxTargets ?? 1,
    };
}

/** Runs before the parts of the system, so its scores are not there yet */
export function assembleParticipant(a: {
    character: CharacterFromPrisma;
    rules: Ruleset;
    refs: BuildRefs;
    spell: Awaited<ReturnType<typeof characterSpellcasting>>;
    equipmentGear: ArmourGear | undefined;
    choiceGroups: Parameters<typeof battleDataOf>[0]['choiceGroups'];
    battleId: string;
    side: ParticipantSide;
    instanceNumber?: number;
    gameMinutes?: number;
    dmUserIds?: string[];
}): BattleParticipant {
    const { character, rules, refs, spell, equipmentGear } = a;

    const computedMaxHp = characterBaseHp(character, {
        entries: refs.build?.classes,
        rules,
        characteristics: character.characteristics,
    }).total;

    const baseStats = ruleSystemOf(rules).combat.baseStats?.(
        character,
        equipmentGear,
        rules
    );

    return {
        basicInfo: basicInfoOf(character, a.battleId, a.side, a.instanceNumber),
        abilities: participantAbilities({
            character,
            rules,
            refs,
            baseStats,
            equipmentGear,
        }),
        combatStats: combatStatsOf(character, baseStats, computedMaxHp),
        spellcasting: spell.spellcasting,
        battleData: battleDataOf({
            character,
            refs,
            rules,
            choiceGroups: a.choiceGroups,
            schoolMastery: spell.schoolMastery,
            itemPools: spell.itemPools,
            gameMinutes: a.gameMinutes,
            dmUserIds: a.dmUserIds,
        }),
        actionFlags: {
            hasUsedAction: false,
            hasUsedBonusAction: false,
            hasUsedReaction: false,
            hasExtraTurn: false,
        },
    } as BattleParticipant;
}
