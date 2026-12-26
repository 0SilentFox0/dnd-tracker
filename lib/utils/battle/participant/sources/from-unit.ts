import type { Prisma } from '@prisma/client';

import { damageModelStamp } from './damage-model';
import { runParticipantParts } from './parts';
import { unitBattleAttacks } from './unit-attacks';

import {
    CombatStatus,
    ParticipantSide,
    ParticipantSourceType,
} from '@/lib/constants/battle';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import { bakePassives } from '@/lib/utils/abilities/build/bake';
import { collectUnitAbilities } from '@/lib/utils/abilities/build/collect';
import { immunityAbilities } from '@/lib/utils/abilities/build/immunities';
import { resolveLimitFormulas } from '@/lib/utils/abilities/build/limit-formulas';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import { scaleAbilities, withScales } from '@/lib/utils/abilities/build/scales';
import type { UnitFromPrisma } from '@/lib/utils/battle/types/participant';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import { fromJson } from '@/lib/utils/common/records/json';
import { getUnitImmunities } from '@/lib/utils/races/race-effects';
import { type Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { withColumnView } from '@/lib/utils/rules/systems/columns/column-view';
import { systemSlotOf } from '@/lib/utils/rules/systems/slot';
import {
    monsterSenseAbilities,
    multiattackAbilities,
    unitXp,
} from '@/lib/utils/units/monster';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { Unit } from '@/types/content/units';

function isStatblockUnit(rules: Ruleset, unit: UnitFromPrisma): boolean {
    return ruleSystemOf(rules).participant?.unitStatblock?.(unit) ?? false;
}

type UnitRace = Prisma.RaceGetPayload<object> | null;

type UnitStatblock = NonNullable<Unit['statblock']>;

function unitModifiers(unit: UnitFromPrisma) {
    return {
        strength: getAbilityModifier(unit.strength),
        dexterity: getAbilityModifier(unit.dexterity),
        constitution: getAbilityModifier(unit.constitution),
        intelligence: getAbilityModifier(unit.intelligence),
        wisdom: getAbilityModifier(unit.wisdom),
        charisma: getAbilityModifier(unit.charisma),
    };
}

type UnitTraits = ReturnType<
    NonNullable<ReturnType<typeof ruleSystemOf>['traits']>['unitBuild']
>;

function unitAbilities(
    unit: UnitFromPrisma,
    race: UnitRace,
    rules: Ruleset,
    monster: boolean,
    statblock: UnitStatblock,
    creatureType: string | undefined,
    traits?: UnitTraits
): BattleParticipant['abilities'] {
    const baseStats = ruleSystemOf(rules).combat.baseStats?.(
        unit,
        undefined,
        rules
    );

    return {
        level: unit.level,
        initiative: baseStats?.initiative ?? unit.initiative,
        baseInitiative: baseStats?.initiative ?? unit.initiative,
        strength: unit.strength,
        dexterity: unit.dexterity,
        constitution: unit.constitution,
        intelligence: unit.intelligence,
        wisdom: unit.wisdom,
        charisma: unit.charisma,
        modifiers: unitModifiers(unit),
        proficiencyBonus: unit.proficiencyBonus,
        race: race?.name ?? '',
        raceId: race?.id,
        ...(monster && damageModelStamp(rules)),
        ...systemSlotOf(
            traits
                ? traits.fields
                : ruleSystemOf(rules).combat.participantFields?.(unit, undefined, rules)
        ),
        ...(creatureType && { creatureType }),
        ...(statblock.size && { size: statblock.size }),
    };
}

function unitCombatStats(
    unit: UnitFromPrisma,
    rules: Ruleset
): BattleParticipant['combatStats'] {
    return {
        maxHp: unit.maxHp,
        currentHp: unit.maxHp,
        tempHp: 0,
        armorClass: unit.armorClass,
        speed:
            ruleSystemOf(rules).combat.baseStats?.(unit, undefined, rules)
                .speed ?? unit.speed,
        gridSize: unit.gridSize ?? 1,
        status: CombatStatus.ACTIVE,
        minTargets: unit.minTargets ?? 1,
        maxTargets: unit.maxTargets ?? 1,
    };
}

function unitBattleData(
    unit: UnitFromPrisma,
    statblock: UnitStatblock,
    resolvedAbilities: ResolvedAbility[],
    traits?: UnitTraits
): BattleParticipant['battleData'] {
    return {
        attacks: [...unitBattleAttacks(unit), ...(traits?.attacks ?? [])],
        activeEffects: [],
        equippedArtifacts: [],
        resolvedAbilities,
        abilityUsage: {},
        pendingExtraActions: 0,
        ...(statblock.senses && { senses: statblock.senses }),
        ...(statblock.movement && { movement: statblock.movement }),
        ...(statblock.languages && { languages: statblock.languages }),
        ...(statblock.telepathy !== undefined && {
            telepathy: statblock.telepathy,
        }),
    };
}

export async function createBattleParticipantFromUnit(
    row: UnitFromPrisma,
    battleId: string,
    side: ParticipantSide,
    instanceNumber: number,
    racesById: Record<string, Prisma.RaceGetPayload<object> | null> | undefined,
    rules: Ruleset
): Promise<BattleParticipant> {
    const system = ruleSystemOf(rules);

    const unit = withColumnView(row, system);

    const race: UnitRace = racesById?.[unit.raceId ?? ''] ?? null;

    const monster = isStatblockUnit(rules, unit);

    const xp = unitXp(unit, system);

    const statblock = monster ? ((unit.statblock ?? {}) as UnitStatblock) : {};

    const creatureType = ((unit.statblock ?? {}) as UnitStatblock)
        .creatureType;

    const resolvedAbilities = [
        ...collectUnitAbilities(unit, race),
        ...(monster ? multiattackAbilities(unit) : []),
        ...monsterSenseAbilities(unit, statblock.senses),
        ...immunityAbilities(getUnitImmunities(fromJson<Unit>(unit)), {
            type: 'unit',
            id: unit.id,
        }),
        ...mechanicAbilities(rules, 'units'),
        ...scaleAbilities(rules, 'units'),
    ];

    const traits = system.traits?.unitBuild(
        unit,
        resolvedAbilities,
        rules
    );

    const participant: BattleParticipant = {
        basicInfo: {
            id: `${unit.id}-${instanceNumber}-${Date.now()}`,
            battleId,
            sourceId: unit.id,
            sourceType: ParticipantSourceType.UNIT,
            instanceNumber,
            instanceId: `${unit.id}-${instanceNumber - 1}`,
            name: `${unit.name} #${instanceNumber}`,
            avatar: unit.avatar || undefined,
            side,
            controlledBy: CONTROLLED_BY_DM,
            ...(xp !== null && { xp }),
        },
        abilities: unitAbilities(
            unit,
            race,
            rules,
            monster,
            statblock,
            creatureType,
            traits
        ),
        combatStats: unitCombatStats(unit, rules),
        spellcasting: {
            spellSlots: {},
            knownSpells: (unit.knownSpells as string[]) || [],
        },
        battleData: unitBattleData(
            unit,
            statblock,
            resolvedAbilities,
            traits
        ),
        actionFlags: {
            hasUsedAction: false,
            hasUsedBonusAction: false,
            hasUsedReaction: false,
            hasExtraTurn: false,
        },
    };

    const assembled = runParticipantParts(
        system.participant?.fromUnit,
        participant,
        { row: unit, rules, refs: {} }
    );

    return resolveLimitFormulas(
        bakePassives(withScales(assembled, unit, rules, 'units'))
    );
}
