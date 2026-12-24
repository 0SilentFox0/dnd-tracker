import type {
    AbilityUsageCounter,
    ResolvedAbility,
    StaticEffect,
} from './abilities';

import {
    AttackType,
    type BattleStatus,
    type CombatStatusType,
    ParticipantSide,
    type ParticipantSourceTypeValue,
} from '@/lib/constants/battle';
import type { HeroArchetypeKey } from '@/lib/constants/hero-archetypes';
import type { CreatureSize } from '@/lib/constants/monster';
import type { RulesEdition } from '@/lib/constants/rules';
import type { WeaponTrait } from '@/lib/constants/weapon-traits';
import type {
    ForcedActionKind,
    NonRandomEffect,
    RestrictedActionKind,
    SaveTally,
} from '@/lib/utils/abilities/schema';
import type { SystemEffect } from '@/lib/utils/abilities/schema/system-effects';
import type { FxAuraKind } from '@/lib/utils/battle/fx';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { ModuleVocabId } from '@/lib/utils/rules/systems/vocab';
import type {
    InlineCast,
    SpellCost,
    SpellResolution,
} from '@/lib/utils/spells/model/schema';
import type { StoredSpellSlots } from '@/lib/utils/spells/slot-keys';
import type { CriticalEffect } from '@/types/battle-crits';
import type {
    AnchoredZoneState,
    Direction8,
    GridPoint,
    PendingHit,
} from '@/types/battle-grid';
import type { AbilityKey, SetProgress } from '@/types/characters';
import { SkillLevel } from '@/types/skill-tree';
import type { LogLine } from '@/types/text';

export type { CriticalEffect };
export { AttackType, ParticipantSide };

export { SkillLevel };

/** How far a caster has mastered a school of magic */
export type MasteryTier = 'basic' | 'advanced' | 'expert';

export interface ForcedActionState {
    action: ForcedActionKind;
    sourceId?: string;
    direction?: Direction8;
}

export interface RestrictedActionsState {
    only: RestrictedActionKind[];
    left: number;
}

type SaveModeIf = Extract<SpellResolution, { kind: 'save' }>['saveModeIf'];

export interface HitRiderState {
    attackKind: 'melee' | 'ranged' | 'any';
    extraDice: string;
    damageType: string;
    chargesLeft: number;
    casterId: string;
    consumeOnMiss?: boolean;
    save?: {
        ability: AbilityKey;
        dc?: number;
        onFail: NonRandomEffect[];
        saveModeIf?: SaveModeIf;
    };
    onHit?: NonRandomEffect[];
    extraVs?: { creatureTypes: string[]; dice: string };
}

export interface ActiveEffect {
    id: string;
    name: string;
    label?: LogLine;
    type: 'buff' | 'debuff' | 'condition';
    description?: LogLine;
    icon?: string;
    duration: number;
    suppressedUntil?: number;
    appliedAt: {
        round: number;
        timestamp: Date;
    };
    effects: Array<{
        type: string;
        value: number;
        isPercentage?: boolean;
        damageType?: string;
    }>;
    dotDamage?: {
        damagePerRound: number;
        dice?: string;
        /** Suppression cut taken when applied; rerolled dice ticks are cut by it too */
        weakenPercent?: number;
        damageType: string;
        fromSpell?: boolean;
        tick?: 'turnEnd' | 'failedSave' | 'sourceTurnStart';
        studyDc?: number;
        /** Ends the wound when the bearer or an adjacent ally passes this skill check with the `stanch` action */
        endCheck?: { skill: string; dc: number };
    };
    hotHeal?: {
        healPerRound: number;
        temp?: true;
    };
    fxElement?: string;
    fxAura?: FxAuraKind;
    breakOnDamage?: boolean;
    breakOnDamageFrom?: 'sourceSide';
    consumeOn?: 'ownAttack' | 'ownHit' | 'attackAgainst';
    expireAtTurnEnd?: boolean;
    countdownAtTurnStart?: boolean;
    armed?: boolean;
    charmOrigin?: { side: ParticipantSide; controlledBy: string };
    abilityKey?: string;
    /** Stripped server-side from non-DM views of participants whose stats the viewer cannot see (e.g. a concealed miscast condition) */
    concealed?: true;
    abilityEffects?: (StaticEffect | SystemEffect)[];
    source?: {
        participantId: string;
        name: string;
        abilityName?: string;
        icon?: string | null;
        personal?: boolean;
    };
    permanent?: boolean;
    zone?: { ownerId: string; key: string };
    /** Applied by a carrying zone: the bearer moves with it */
    carriedByZone?: string;
    saveEnds?: {
        ability: AbilityKey;
        dc: number;
        tally?: SaveTally;
        when?: 'noSightOfSource' | 'trigger' | 'sourceTurnStart';
        by?: 'action';
    };
    cureSave?: { ability: AbilityKey; dc: number };
    saveTally?: { s: number; f: number };
    endsOn?: ('allyHelp' | 'ownAction' | 'outOfSight' | 'sourceDown')[];
    /** The bearer's restraint is a destructible object: attacked with `breakFree`, ends at 0 hp */
    breakable?: {
        ac: number;
        hp: number;
        vulnerable?: string[];
        immune?: string[];
    };
    endsMinFeet?: number;
    escapeDc?: number;
    linkedTo?: string;
    concentrationOf?: { casterId: string; castId: string };
    hitRider?: HitRiderState;
    granted?: {
        abilities: ResolvedAbility[];
        casterId: string;
        consumeOnUse?: true;
    };
    /** Attacks lent to the bearer while the effect lasts (`granted:*` ids); mirrored into `battleData.attacks` by `syncGrantedAttacks` */
    grantedAttacks?: BattleAttack[];
    /** Frozen at cast; read by `effectiveAttack` to rewrite the bearer's weapon attacks */
    weaponOverride?: WeaponOverrideState;
    anchoredZone?: AnchoredZoneState;
    anchorOf?: string;
    concentration?: {
        castId: string;
        spellName: string;
        tracksEffects?: true;
    };
    exhaustionHpHalved?: number;
    /** Max HP taken by this effect; given back when it ends */
    maxHpReduced?: number;
    exhaustionVariant?: RulesEdition;
    /** The bearer is off the grid (banished, ethereal or swallowed) until this effect ends; `hostId` is the swallower */
    offMap?: {
        mode: 'banish' | 'ethereal' | 'engulfed';
        hostId?: string;
        escape?: { ability: AbilityKey; dc: number };
        regurgitate?: { damage: number; dc: number; feet: number };
    };
}

export interface EquippedArtifact {
    artifactId: string;
    name: string;
    slot: string; // weapon, shield, cloak, ring, helmet, amulet, item
    setId?: string | null;
    bonuses: Record<string, number>;
    modifiers: Array<{
        type: string;
        value: number | string;
        isPercentage?: boolean;
    }>;
}

export interface WeaponOverrideState {
    appliesTo: 'melee' | 'ranged' | 'all';
    ability?: string;
    die?: string;
    damageType?: string;
    extraDice?: string;
    extraDamageType?: string;
    attackBonus?: number;
    damageBonus?: number;
    magical?: true;
}

export interface BattleAttack {
    id?: string;
    name: string;
    type: AttackType;
    attackBonus: number;
    damageDice: string;
    damageType: string;
    range?: string;
    properties?: string;
    targetType?: 'target' | 'aoe';
    minTargets?: number;
    maxTargets?: number;
    damageDistribution?: number[];
    guaranteedDamage?: number;
    traits?: WeaponTrait[];
    versatileDice?: string;
    hand?: 'off';
    damageBonus?: number;
    weaponCategory?: 'simple' | 'martial';
    /** Opaque rule-system data (the system's codec narrows it) */
    system?: SystemSlot;
    ammo?: { capacity: number; reload?: number };
    reachCells?: number;
    blastRadius?: number;
    /** Shootable while enemies are adjacent */
    ignoresEngagement?: true;
    /** Damage comes from `damageDice`/`damageBonus` only, without hero level dice */
    noLevelDice?: true;
    /** Set by `effectiveAttack`: the ability the attack and damage rolls use instead of the default */
    abilityOverride?: string;
    /** Set by `effectiveAttack`: dice added on top of the weapon dice */
    extraDamage?: { dice: string; type: string };
    /** Set by `effectiveAttack` so a second application is a no-op */
    overridden?: true;
}

export interface SummonLife {
    spellId: string;
    expiresRound?: number;
    concentrationOf?: { casterId: string; castId: string };
    casterId?: string;
}

export interface BattleParticipantBasicInfo {
    id: string;
    battleId: string;
    sourceId: string;
    sourceType: ParticipantSourceTypeValue;
    instanceNumber?: number;
    instanceId?: string;
    name: string;
    avatar?: string;
    side: ParticipantSide;
    controlledBy: string;
    isExtraTurnSlot?: boolean;
    xp?: number;
}

export interface BattleParticipantAbilities {
    /** Opaque rule-system data (the system's codec narrows it) */
    system?: SystemSlot;
    creatureType?: string;
    size?: CreatureSize;
    cr?: number;
    /** Tag the rule system stamps on class-mode heroes and statblock monsters */
    damageModel?: string;
    level: number;
    initiative: number;
    baseInitiative: number;
    initiativeBonus?: number;
    strength: number;
    dexterity: number;
    constitution: number;
    intelligence: number;
    wisdom: number;
    charisma: number;
    modifiers: {
        strength: number;
        dexterity: number;
        constitution: number;
        intelligence: number;
        wisdom: number;
        charisma: number;
    };
    proficiencyBonus: number;
    race: string;
    raceId?: string;
    primaryAbility?: AbilityKey;
    meleeMultiplier?: number;
    rangedMultiplier?: number;
    magicMultiplier?: number;
    archetypeKey?: HeroArchetypeKey | 'universal';
    /** Legacy snapshots */
    archetypeName?: string;
    proficiencies?: { armor: string[]; weapons: string[] };
    saveProficiencies?: AbilityKey[];
    skillProficiencies?: SkillKey[];
    /** Manual half (0.5) and expertise (2) levels; the rest of the proficient skills are 1. */
    skillLevels?: Partial<Record<SkillKey, 0.5 | 2>>;
    halfProficiency?: true;
    heroDice?: {
        melee?: Record<number, string>;
        ranged?: Record<number, string>;
    };
}

export interface SpellGrant {
    spellId: string;
    key?: string;
    label?: LogLine;
    via?: 'grant' | 'slotOrGrant';
    pool?: string;
    cost?: number;
    castLevel?: number;
    dc?: number;
    dcAbility?: AbilityKey;
    rest?: 'short' | 'long';
    attackBonus?: number;
    upcast?: { maxLevel: number; extraCost: number };
    legendaryOnly?: true;
    inline?: InlineCast;
    expiresRound?: number;
    concentrationOf?: { casterId: string; castId: string };
    castCost?: SpellCost;
    /** spends this much movement instead of an action, once per round */
    moveFeet?: number;
    /** casting it does not spend the turn action (cast as part of another spell) */
    noAction?: true;
}

export interface BattleParticipantCombatStats {
    maxHp: number;
    currentHp: number;
    tempHp: number;
    armorClass: number;
    speed: number;
    gridSize?: number;
    status: CombatStatusType;
    minTargets: number;
    maxTargets: number;
}

export interface BattleParticipantSpellcasting {
    spellcastingAbility?: AbilityKey;
    spellSaveDC?: number;
    spellAttackBonus?: number;
    spellSlots: StoredSpellSlots;
    knownSpells: string[];
    slotSpells?: string[]; // independent slotted-cast right, not knowledge from items/grants only
    grants?: SpellGrant[];
    /** Per-spell casting ability from a feat's bound choice; wins over the class ability and grant dcAbility */
    abilityBySpell?: Record<string, AbilityKey>;
}

export interface AirborneState {
    landAt?: GridPoint;
    targetId?: string;
    since: number;
    percent: number;
    name: string;
}

export interface LegendaryState {
    actions: number;
    actionsLeft: number;
    resistLeft: number;
    /** Legendary resistances used so far; the lair module restores the pool from it */
    resistSpent?: number;
}

export type LegendaryOption =
    | { kind: 'attack'; attackIndex: number; targetId: string }
    | {
          kind: 'ability' | ModuleVocabId<'legendaryKinds'>;
          abilityKey: string;
          targetIds?: string[];
      };

export interface AbilityPool {
    label: string;
    max: number;
    rest: 'short' | 'long' | null;
    regain?: number;
    recharge?: 4 | 5 | 6;
}

export interface TransformState {
    unitId: string;
    hpMode?: 'pool' | 'tempHp';
    castId: string;
    expiresRound?: number;
    concentrationOf?: { casterId: string; castId: string };
    saved: {
        maxHp: number;
        currentHp: number;
        tempHp: number;
        armorClass: number;
        speed: number;
        gridSize?: number;
        status: CombatStatusType;
        strength: number;
        dexterity: number;
        constitution: number;
        modifiers: {
            strength: number;
            dexterity: number;
            constitution: number;
        };
        attacks: BattleAttack[];
        movement?: BattleParticipantBattleData['movement'];
        creatureType?: string;
        size?: CreatureSize;
    };
}

export interface IngredientStockItem {
    id: string;
    key: string;
    name: string;
    worthGp: number;
    qty: number;
    used: number;
}

export interface IngredientStock {
    items: IngredientStockItem[];
    purseCp: number;
    usedCp: number;
}

export interface BattleParticipantBattleData {
    ingredientStock?: IngredientStock;
    /** attack id → shots left; seeded at battle start from the weapon capacity, never persisted between battles */
    ammo?: Record<string, number>;
    /** Per-system participant state; stored in the `state` column, not the snapshot */
    system?: SystemSlot;
    /** attack id → owner turn ends left until the magazine refills */
    reload?: Record<string, number>;
    pendingCast?: {
        spellId: string;
        spellName: string;
        remainingRounds: number;
        totalRounds: number;
        lastRound: number;
        grantKey?: string;
        slotKey?: string;
        castLevel?: number;
    };
    attacks: BattleAttack[];
    activeEffects: ActiveEffect[];
    equippedArtifacts: EquippedArtifact[];
    artifactSets?: SetProgress[];
    pendingExtraActions?: number;
    forcedAction?: ForcedActionState;
    restrictedActions?: RestrictedActionsState;
    attacksLeft?: number;
    /** Attacks usable only with the item `sourceId`; cleared at turn reset */
    boundAttacks?: { sourceId: string; left: number }[];
    /** The participant lies at 0 HP rolling death saves; set by the system together with its slot */
    dying?: true;
    summonedBy?: string;
    phantomOf?: string;
    object?: SummonLife;
    summonLife?: SummonLife;
    transform?: TransformState;
    dismissed?: boolean;
    extraTurnActive?: boolean;
    reserved?: boolean;
    revealPending?: boolean;
    resolvedAbilities: ResolvedAbility[];
    abilityUsage?: Record<string, AbilityUsageCounter>;
    pools?: Record<string, AbilityPool>;
    charmReturn?: { side: ParticipantSide; controlledBy: string };
    schoolMastery?: Record<string, MasteryTier>;
    auraZones?: Record<string, number>;
    position?: GridPoint;
    dormant?: boolean;
    facing?: Direction8;
    escaped?: boolean;
    mazeWakeRound?: number;
    movementUsed?: number;
    extraMovement?: number;
    readied?: { kind: 'attack'; round: number };
    turnStartPosition?: GridPoint;
    returnedThisTurn?: boolean;
    airborne?: AirborneState;
    hazardHitRound?: number;
    damagedByTypes?: string[];
    /** damage dealt to this swallower by creatures it holds since its last turn began */
    swallowDamage?: number;
    damageReductionUsed?: true;
    pendingHits?: PendingHit[];
    zoneHits?: Record<string, number>;
    damageMultiplier?: number;
    hpMultiplier?: number;
    legendary?: LegendaryState;
    lairResistances?: number;
    senses?: {
        darkvision?: number;
        blindsight?: number;
        tremorsense?: number;
        truesight?: number;
        passivePerception?: number;
    };
    movement?: {
        fly?: number;
        swim?: number;
        climb?: number;
        burrow?: number;
        hover?: boolean;
    };
    languages?: string;
    telepathy?: number;
}

export interface BattleParticipantActionFlags {
    hasUsedAction: boolean;
    hasUsedBonusAction: boolean;
    hasUsedReaction: boolean;
    hasExtraTurn: boolean;
}

export interface BattleParticipant {
    basicInfo: BattleParticipantBasicInfo;
    abilities: BattleParticipantAbilities;
    combatStats: BattleParticipantCombatStats;
    spellcasting: BattleParticipantSpellcasting;
    battleData: BattleParticipantBattleData;
    actionFlags: BattleParticipantActionFlags;
}

export interface BattleFace {
    id: string;
    name: string;
    avatar: string | null;
}

export interface BattleSideSummary {
    count: number;
    faces: BattleFace[];
}

export interface BattleListMap {
    background: string | null;
    cols: number;
    rows: number;
    gridType: 'square' | 'hex';
    maze?: boolean;
}

export interface BattleListCardData {
    id: string;
    name: string;
    description: string | null;
    status: BattleStatus;
    currentRound: number;
    createdAt: string;
    startedAt: string | null;
    completedAt: string | null;
    map: BattleListMap | null;
    sides: { ally: BattleSideSummary; enemy: BattleSideSummary };
    result: 'victory' | 'defeat' | null;
}

export interface BattlePreparationParticipant {
    id: string;
    type: ParticipantSourceTypeValue;
    side: ParticipantSide;
    quantity?: number;
    reserved?: number;
    starts?: (GridPoint | null)[];
}
