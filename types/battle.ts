import type {
    AbilityUsageCounter,
    ResolvedAbility,
    StaticEffect,
} from './abilities';

import {
    AttackType,
    type CombatStatusType,
    ParticipantSide,
    type ParticipantSourceTypeValue,
} from '@/lib/constants/battle';
import type { CreatureSize } from '@/lib/constants/content/monster';
import type { WeaponTrait } from '@/lib/constants/content/weapon-traits';
import type { RulesEdition } from '@/lib/constants/rules';
import type { NonRandomEffect, SaveTally } from '@/lib/utils/abilities/schema';
import type { SystemEffect } from '@/lib/utils/abilities/schema/system-effects';
import type { FxAuraKind } from '@/lib/utils/battle/fx';
import type { MagicPayment } from '@/lib/utils/rules/magic-layers/schema';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { ModuleVocabId } from '@/lib/utils/rules/systems/vocab';
import type {
    InlineCast,
    SpellCost,
    SpellResolution,
} from '@/lib/utils/spells/model/schema';
import type { StoredSpellSlots } from '@/lib/utils/spells/slot-keys';
import type { CriticalEffect } from '@/types/battle/crits';
import type {
    AnchoredZoneState,
    Direction8,
    GridPoint,
    PendingHit,
} from '@/types/battle/grid';
import type {
    AirborneState,
    ForcedActionState,
    IngredientStock,
    LegendaryState,
    RestrictedActionsState,
    SummonLife,
    TransformState,
} from '@/types/battle/participant-state';
import type { ScaleBattleState } from '@/types/battle/scales';
import type { AbilityKey } from '@/types/characters';
import type { SetProgress } from '@/types/characters/sheet';
import type { LogLine } from '@/types/text';

export type { CriticalEffect };
export { AttackType, ParticipantSide };

/** How far a caster has mastered a school of magic */
export type MasteryTier = 'basic' | 'advanced' | 'expert';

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
    /** Gone when any participant's turn ends */
    turnUse?: true;
    countdownAtTurnStart?: boolean;
    armed?: boolean;
    /** Counted by this creature's turns, not the bearer's */
    clock?: { id: string; at: 'turnStart' | 'turnEnd' };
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
        /** Put by a spell: repeated saves keep the advantage against spells */
        vsSpell?: boolean;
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
        /** The cast that put it: the events of that cast do not set it off */
        castId?: string;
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
    archetypeKey?: string;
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

/** How a hero pays for spells when the campaign changes it; absent: the system's own resource */
export interface CastLayer {
    pay: MagicPayment;
    prices: number[];
    healthPrices: number[];
    shortfall: 'refuse' | 'health';
    /** Highest spell level a cast may be raised to */
    top: number;
    raise: boolean;
}

export interface BattleParticipantSpellcasting {
    layer?: CastLayer;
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
    /** Not kept between battles */
    volatile?: true;
    perRound?: number;
}

export interface BattleParticipantBattleData extends ScaleBattleState {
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
    /** The round of the last extra turn taken: one per round */
    extraTurnRound?: number;
    /** What the server resumes once the open checks are answered */
    turnResume?: 'advance' | 'forced';
    /** On the current participant while checks are open: the turn timer gets this time back */
    turnPausedAt?: number;
    /** The round in which the turn-start mechanics of the participant have run */
    mechanicsTurnRound?: number;
    /** The round in which the magic reserve has regenerated */
    regenRound?: number;
    reserved?: boolean;
    revealPending?: boolean;
    resolvedAbilities: ResolvedAbility[];
    abilityUsage?: Record<string, AbilityUsageCounter>;
    pools?: Record<string, AbilityPool>;
    charmReturn?: { side: ParticipantSide; controlledBy: string };
    schoolMastery?: Record<string, MasteryTier>;
    auraZones?: Record<string, number>;
    position?: GridPoint;
    /** Sent to players, never stored: lit by a carrier they do not see, whose light their client cannot count */
    litUnseen?: boolean;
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

export interface BattlePreparationParticipant {
    id: string;
    type: ParticipantSourceTypeValue;
    side: ParticipantSide;
    quantity?: number;
    reserved?: number;
    starts?: (GridPoint | null)[];
}
