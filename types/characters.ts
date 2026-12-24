import type { PublicUser } from './campaigns';
import type { CharacterClassEntry, ClassProgression } from './classes';
import type { EquippedItems, InventoryItem } from './inventory';
import type { StoryChapter } from './scenario';
import type { BookSpell } from './spells';

import type { AbilityKey } from '@/lib/constants/abilities';
import { type SpellcastingAbility } from '@/lib/constants/abilities';
import { AttackType } from '@/lib/constants/battle';
import type { CharacterLogKindValue } from '@/lib/constants/character-log';
import {
    type CharacterTypeValue,
    type GoalAuthorValue,
    type GoalKind,
    type GoalStatus,
    type TOKEN_COLORS,
} from '@/lib/constants/characters';
import type { HeroKind } from '@/lib/constants/hero-kinds';
import type { AbilityFlowSummary } from '@/lib/utils/abilities/segments';
import type { SheetEffectEntry } from '@/lib/utils/characters/sheet-effects/schema';
import type { SkillLevel } from '@/lib/utils/characters/skills';
import type { SkillKey } from '@/lib/utils/rules/systems/skill-keys';
import type { SystemData, SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { ModuleVocabId } from '@/lib/utils/rules/systems/vocab';
import type { BackgroundSelection } from '@/types/backgrounds';
import type {
    CharacterFeat,
    Picks,
    SheetChoices,
    TextRef,
} from '@/types/choices';

export type { AbilityKey };

export type TokenColor = (typeof TOKEN_COLORS)[number];

export interface CharacterToken {
    id: string;
    color: TokenColor;
    label: string;
    createdAt: string;
}

export interface CharacterGoal {
    id: string;
    text: string;
    title?: string;
    kind?: GoalKind;
    status: GoalStatus;
    author: GoalAuthorValue;
}

/** Flat partial PATCH body (fields outside the nested form shape). */
export interface CharacterFlatPatch {
    knownSpells?: string[];
}

export interface CharacterFormData {
    characteristics?: SystemData | null;
    systemBaseline?: unknown;
    basicInfo: {
        name: string;
        type: CharacterTypeValue;
        controlledBy: string;
        level: number;
        class: string;
        subclass?: string;
        classes?: CharacterClassEntry[];
        archetype?: string;
        race: string;
        subrace?: string;
        alignment?: string;
        background?: string;
        backgroundId?: string | null;
        backgroundChoices?: Picks;
        backgroundFeatPicks?: Picks;
        avatar?: string;
    };
    abilityScores: {
        strength: number;
        dexterity: number;
        constitution: number;
        intelligence: number;
        wisdom: number;
        charisma: number;
        primaryAbility: AbilityKey | null;
    };
    combatStats: {
        armorClass: number;
        initiative: number;
        speed: number;
        minTargets: number;
        maxTargets: number;
        morale: number;
    };
    skills: {
        savingThrows: Record<string, boolean>;
        skills: Record<string, SkillLevel>;
    };
    spellcasting: {
        spellcastingAbility?: SpellcastingAbility;
        spellSlots?: Record<string, { max: number; current: number }>;
        knownSpells: string[];
    };
    roleplay: {
        languages: string[];
        proficiencies: Record<string, string[]>;
        immunities?: string[];
    };
    abilities: {
        personalSkillId: string;
    };
    choices?: Partial<BackgroundSelection> & {
        raceChoices: Picks;
        feats: CharacterFeat[];
    };
}

export interface Character {
    id: string;
    campaignId: string;
    type: string;
    controlledBy: string;
    name: string;
    level: number;
    class: string;
    subclass?: string;
    raceChoices?: Picks;
    feats?: CharacterFeat[];
    classes?: CharacterClassEntry[];
    race: string;
    subrace?: string;
    alignment?: string;
    background?: string;
    backgroundId?: string | null;
    backgroundChoices?: Picks;
    backgroundFeatPicks?: Picks;
    avatar?: string;
    strength: number;
    dexterity: number;
    constitution: number;
    intelligence: number;
    wisdom: number;
    charisma: number;
    armorClass: number;
    initiative: number;
    speed: number;
    savingThrows: Record<string, boolean>;
    skills: Record<string, SkillLevel>;
    spellcastingAbility?: SpellcastingAbility | null;
    spellSlots?: Record<string, { max: number; current: number }>;
    knownSpells: string[];
    languages: string[];
    proficiencies: Record<string, string[]>;
    immunities?: string[];
    morale?: number;
    minTargets: number;
    maxTargets: number;
    personalSkillId?: string | null;
    primaryAbility?: AbilityKey | null;
    goals?: CharacterGoal[];
    archetype?: string | null;
    characteristics?: SystemData | null;
    experience?: number;
    skillTreeProgress?: Record<
        string,
        { level?: string; unlockedSkills?: string[] }
    >;
    seenLevel?: number | null;
    createdAt: string;
    updatedAt: string;
    user?: PublicUser | null;
    inventory?: {
        id: string;
        equipped: EquippedItems;
        backpack: InventoryItem[];
        items: InventoryItem[];
        gold: number;
        silver: number;
        copper: number;
    };
}

/** What a hero is in a system that keeps it outside the class columns */
export interface HeroRole {
    name: string;
    level: number;
}

export type CharacterListItem = Pick<
    Character,
    | 'id'
    | 'campaignId'
    | 'type'
    | 'controlledBy'
    | 'name'
    | 'level'
    | 'class'
    | 'race'
    | 'subrace'
    | 'avatar'
    | 'constitution'
    | 'archetype'
    | 'classes'
    | 'armorClass'
    | 'initiative'
    | 'characteristics'
> & {
    user?: { displayName: string } | null;
    reviewNote?: string | null;
    experience?: number;
    inspiration?: boolean;
    resources?: CharacterResources;
    maxHp?: number;
    role?: HeroRole;
};

export type SheetLineSource =
    | 'base'
    | 'ability'
    | 'proficiency'
    | 'weapon'
    | 'level'
    | 'dice'
    | 'skill'
    | 'race'
    | 'artifact'
    | ModuleVocabId<'abilitySources'>
    | 'unit'
    | 'character'
    | 'effect'
    | 'action'
    | 'multiplier';

export interface SheetLine {
    label: string;
    params?: TextRef['params'];
    suffix?: string;
    value: string;
    source?: SheetLineSource;
}

export interface SheetTotal {
    total: number;
    lines: SheetLine[];
}

export interface SheetAbility {
    key: AbilityKey;
    score: number;
    mod: number;
    isPrimary: boolean;
    lines: SheetLine[];
}

export interface SheetAttack {
    id: string;
    name: string;
    kind: AttackType;
    toHit: SheetTotal;
    avgDamage: SheetTotal;
}

export interface SheetCheck {
    key: string;
    label: string;
    ability: AbilityKey;
    bonus: number;
    proficient: boolean;
    expertise?: true;
    half?: true;
}

export interface SheetArtifact {
    id: string;
    name: string;
    icon: string | null;
    slot: string;
    rarity: string | null;
    description: string | null;
    effects: AbilityFlowSummary[];
    attunement?: 'attuned' | 'required';
    carried?: true;
    systemStats?: unknown;
}

export interface SetProgress {
    setId: string;
    name: string;
    have: number;
    total: number;
    complete: boolean;
    effects: AbilityFlowSummary[];
}

export interface CharacterSheet {
    system: string;
    systemSlot?: SystemSlot;
    viewer: { isDM: boolean; isOwner: boolean };
    review: { pending: boolean; note: string | null };
    maxLevel?: number;
    identity: {
        id: string;
        name: string;
        avatar: string | null;
        level?: number;
        className?: string;
        subclass?: string | null;
        race: string;
        subrace?: string | null;
        raceIcon: string | null;
        raceColor: string | null;
        classIcon?: string | null;
        role?: HeroRole;
        alignment?: string | null;
    };
    abilities?: SheetAbility[];
    primaryAbility?: AbilityKey | null;
    proficiency?: number;
    hp: SheetTotal;
    armorClass?: SheetTotal;
    initiative: number;
    speed: number;
    morale?: number;
    targets: { min: number; max: number; rangedMax?: number };
    immunities: string[];
    languages: string[];
    proficiencies?: string[];
    attacks: SheetAttack[];
    bestToHit?: number | null;
    saves?: SheetCheck[];
    skills?: SheetCheck[];
    passives?: { perception: number; investigation: number; insight: number };
    magic?: { ability: AbilityKey; saveDC: number; attackBonus: number } | null;
    hitDice?: string | null;
    classTable?: string[];
    classProgression?: ClassProgression[];
    pact?: { level: number; max: number; current: number } | null;
    slots?: { level: number; count: number; current: number }[];
    rest: SheetRest | null;
    spells: BookSpell[];
    items: {
        grid: Record<string, SheetArtifact | null>;
        artifacts: SheetArtifact[];
        sets: SetProgress[];
        attunement?: { used: number; limit: number };
    };
    personalSkill?: {
        id: string;
        name: string;
        icon: string | null;
        description: string | null;
    } | null;
    story: {
        biography: string | null;
        notes: string | null;
        goals: CharacterGoal[];
        tokens: CharacterToken[];
        chapters: StoryChapter[];
    };
    /** Absent when nothing in the composition spends points */
    progression?: {
        freePoints: number;
        level: number;
        seenLevel: number | null;
    };
    choices?: SheetChoices;
    /** Omitted when there are none (egress). */
    sheetEffects?: SheetEffectEntry[];
}

export interface RosterHero {
    id: string;
    name: string;
    avatar: string | null;
    type: CharacterTypeValue;
    equipped: Record<string, { id: string; name: string; gear?: true }>;
}

export interface DraftInput {
    name: string;
    race: string;
    class: string;
    classId?: string;
    archetype: HeroKind;
    alignment?: string;
    background?: string;
    backgroundId?: string | null;
    backgroundChoices?: Picks;
    backgroundFeatPicks?: Picks;
    avatar?: string;
    method: 'standard' | 'pointBuy' | 'rolled';
    strength: number;
    dexterity: number;
    constitution: number;
    intelligence: number;
    wisdom: number;
    charisma: number;
    primaryAbility?: AbilityKey;
    goals?: Array<{ text: string; kind: GoalKind }>;
    choices?: Partial<BackgroundSelection> & {
        raceChoices?: Picks;
        feats?: CharacterFeat[];
        classChoices?: Picks;
    };
    classSkills?: SkillKey[];
}

export type RestKindValue = 'short' | 'long';

export interface StoredCharacterState {
    resources: CharacterResources | null;
    inspiration: boolean | null;
}

export interface CharacterResources {
    /** Pool values the composition declares live under their own keys; read them through `poolValue` */
    [pool: string]: unknown;
    hp?: number;
    tempHp?: number;
    dead?: boolean;
    slotsSpent?: Record<string, number>;
    hitDiceSpent?: Record<string, number>;
    charges?: Record<
        string,
        {
            used: number;
            rest: RestKindValue | null;
            /** uses restored by a short rest even though `rest` is long */ regain?: number;
        }
    >;
    exhaustion?: number;
    shortRestOpen?: boolean;
}

/** Values of the system's resource pools, kept under their own keys at the top level of `characters.resources` */
export type PoolValues = Record<string, number>;

export type ResourcesStored = CharacterResources;

export type RestBody = {
    kind: 'short' | 'long' | 'close' | 'session';
    characterIds: string[];
};

export type SheetRollSubject =
    | { kind: 'check'; skill: SkillKey }
    | { kind: 'check'; ability: AbilityKey }
    | { kind: 'save'; ability: AbilityKey }
    | { kind: 'attack'; attackId: string }
    | { kind: 'damage'; attackId: string; crit?: boolean };

export type SheetTestSubject =
    | { kind: 'test'; characteristic: string }
    | { kind: 'test'; skill: string; spec?: string };

export type SheetRollBody =
    | (SheetRollSubject & { useInspiration?: boolean })
    | (SheetTestSubject & { difficulty?: string; extra?: SystemData });

export type SheetRollResult =
    | SheetD20RollResult
    | SheetDamageRollResult
    | SheetSystemRollResult;

/** A sheet test whose result shape belongs to the rule system */
export interface SheetSystemRollResult {
    kind: 'system';
    data: SystemData;
}

export interface SheetDamageRollResult {
    kind: 'damage';
    label: string;
    dice: { sides: number; value: number }[];
    flat: number;
    total: number;
    crit: boolean;
}

export interface SheetD20RollResult {
    kind: 'check';
    label: string;
    rolls: number[];
    roll: number;
    mod: number;
    bonus: number;
    total: number;
    mode: 'advantage' | 'disadvantage' | 'normal';
    autoFail: boolean;
    inspirationUsed: boolean;
}

export interface HitDieResult {
    die: number;
    roll: number;
    healed: number;
    hpBefore: number;
    hpAfter: number;
    resources: CharacterResources;
}

export type AwardXpBody = {
    characterIds: string[];
    amount: number;
    split: boolean;
    note?: string;
};

export type ResourcesEditBody = {
    pools?: PoolValues;
    hp?: number;
    tempHp?: number;
    exhaustion?: number;
    dead?: boolean;
    reset?: true;
    charges?: Record<string, number>;
    slotsSpent?: Record<string, number>;
};

export interface SheetRest {
    persist: boolean;
    hp: { current: number; max: number; temp: number } | null;
    dead: boolean;
    exhaustion?: number;
    shortRestOpen?: boolean;
    hitDice?: {
        classId: string;
        name: string;
        die: number;
        total: number;
        spent: number;
    }[];
    charges: {
        key: string;
        name: string;
        uses: number;
        used: number;
        rest: 'short' | 'long' | null;
    }[];
    arcaneRecovery?: {
        budget: number;
        maxSlotLevel: number;
        used: boolean;
        slots: { level: number; spent: number }[];
    } | null;
    inspiration?: boolean | null;
    xp: { value: number; next: number | null; levelUp: boolean } | null;
}

export interface CharacterLogEntry {
    id: string;
    kind: CharacterLogKindValue;
    data: Record<string, unknown>;
    createdAt: string;
    actor: { id: string; displayName: string | null } | null;
}

export type { SheetEffectEntry } from '@/lib/utils/characters/sheet-effects/schema';
