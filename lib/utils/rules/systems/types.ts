import type { SystemSkill } from './skill-keys';
import type { SystemData, SystemSlot } from './slot';

import type { HeroKind } from '@/lib/constants/characters/hero-kinds';
import type { Coin } from '@/lib/constants/characters/inventory';
import type { Translator } from '@/lib/i18n/translate/translator';
import type { Recipe } from '@/lib/utils/abilities/templates/types';
import type { ExtractedAttack } from '@/lib/utils/battle/types/participant';
import type { HpBreakdownLine } from '@/lib/utils/characters/hero-hp';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { RuleSystemCombat } from '@/lib/utils/rules/systems/types/combat';
import type {
    RuleSystemConditions,
    RuleSystemConditionSet,
} from '@/lib/utils/rules/systems/types/conditions';
import type { RuleSystemHeroBuild } from '@/lib/utils/rules/systems/types/hero';
import type { SystemLimits } from '@/lib/utils/rules/systems/types/limits';
import type { RuleSystemMagic } from '@/lib/utils/rules/systems/types/magic';
import type { RuleSystemParticipant } from '@/lib/utils/rules/systems/types/participant';
import type { RuleSystemRest } from '@/lib/utils/rules/systems/types/rest';
import type {
    AttackParts,
    LevelResetPart,
    SheetBlock,
    SheetRestCtx,
    SheetRestPart,
    StatColumnsPart,
    StatProfile,
    StatProfileRow,
} from '@/lib/utils/rules/systems/types/sheet';
import type { ResolvedAbility } from '@/types/abilities';
import type { AbilityGroup } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { HeroClassEntry } from '@/types/characters/hero-classes';
import type {
    PoolValues,
    ResourcesStored,
} from '@/types/characters/operations';
import type {
    SheetRollBody,
    SheetRollResult,
} from '@/types/characters/sheet-rolls';
import type { CharacterResources } from '@/types/characters/state';
import type { FeatEntry } from '@/types/content/feats';
import type { LogLine, TextRef } from '@/types/text';

export interface CharacterHpInput {
    level: number;
    constitution: number;
    archetype?: string | null;
}

export interface SheetBlockInput {
    characteristics: unknown;
    resources: CharacterResources;
    participant?: BattleParticipant;
    rules: Pick<Ruleset, 'system'>;
}

/** What a base opens to its own modules beyond the slots above; the base declares the shape by declaration merging, lists concatenate in composition order */
export interface SystemExtensions {}

export type ResourcePoolRow = {
    characteristics: unknown;
    resources: ResourcesStored;
};

export type ResourcePoolSpec = {
    key: string;
    label: TextRef;
    /** Static upper bound of the edit body: above it the request is a 400 */
    bound: number;
    /** Clamp target; undefined = no upper limit */
    max: (row: ResourcePoolRow) => number | undefined;
    editableBy: 'dm' | 'owner';
    onReset: 'max' | 'keep' | 'drop';
    keepOnRest: boolean;
};

export interface SheetTestInput {
    participant: BattleParticipant;
    character: { characteristics?: unknown };
    body: SheetRollBody;
    rules: Ruleset;
    extra?: SystemData;
    rng: Rng;
    inspiration: boolean;
    t: Translator;
    presetRoll?: number;
}

/** `resourcesAfter` holds the absolute resource values the roll leaves (Fortune/Fate spend); the handler writes them under lock */
export type SheetTestResult = SheetRollResult & {
    resourcesAfter?: Record<string, number | Record<string, number>>;
    /** Stored `character_logs.data` of a system result; the core builds it for the d20 kinds */
    logData?: Record<string, unknown>;
};

export type SystemInputCtx =
    | { kind: 'attack'; actor: BattleParticipant; targetCount: number }
    | {
          kind: 'cast';
          actor: BattleParticipant;
          /** A cast outside the cost rules (DM-granted) */
          free: boolean;
          tested: boolean;
      };

/** How the system names its hit points; each role is an existing text key, so wording stays per-language */
export interface HpLabel {
    /** Prefix before the HP figure and the word for them on cards; null shows the bare figure, a card its own word */
    prefix: TextRef | null;
    /** Stat chip caption on the character card */
    chip: LogLine;
    /** `{value}` HP multiplier of a scaled unit */
    scale: TextRef;
    /** `{value}` HP change line of the battle log */
    logChange: TextRef;
    /** Core log lines that name health, said with the word of the system: stored key -> own key of the same values */
    logLines?: Readonly<Record<string, string>>;
    buffHint: TextRef;
    debuffHint: TextRef;
    /** Rich text with `{name}` and `<b>` */
    revive: TextRef;
    /** The DM's health tool: its hint and the step buttons */
    edit: { hint: TextRef; less: TextRef; more: TextRef };
}

/** What the system calls an easy or a hard fight, by the XP of the monsters */
export interface EncounterBudget {
    /** Keys of `battleTerms.encounterDifficulty`, the easiest first */
    difficulties: readonly string[];
    defaultDifficulty: string;
    /** XP of the whole party per difficulty, in the order of `difficulties` */
    thresholds(heroLevels: readonly number[]): readonly number[];
    /** Factor on the monsters' XP for fighting several at once */
    multiplier(monsters: number, partySize: number): number;
}

export interface RuleSystemDefinition {
    key: string;
    participant?: RuleSystemParticipant;
    progression: {
        /** Heroes advance by levels; absent means they do not */
        levels?: true;
        /** Total XP a hero needs for `level`, null past the last one; absent means XP gives no levels */
        xpFor?(level: number): number | null;
        maxHp(input: {
            character: CharacterHpInput;
            entries?: readonly HeroClassEntry[] | null;
            characteristics: unknown;
            rules: Ruleset;
        }): { total: number; breakdown: HpBreakdownLine[] };
        hpLabel: HpLabel;
        /** Proficiency bonus of a level; none means the system has no such bonus */
        proficiency?(level: number, rules: Ruleset): number;
        /** What the `cr` of a unit means; absent means the rating changes nothing */
        unitRating?: {
            xp(rating: number): number;
            /** What a unit of this rating adds to the rolls it is trained in */
            bonus(rating: number): number;
        };
        /** Fights by monster XP (`encounters.balance: 'xp'`); absent means the setup offers fair scaling only */
        encounterBudget?(rules: Ruleset): EncounterBudget;
        /** Columns a level change resets; parts of the composition are merged */
        levelResets?: readonly LevelResetPart[];
        /** Whether the rules switch classes on; absent means the system has none */
        classes?(rules: Ruleset): boolean;
        /** Hero initiative range of the sheet; absent means no sheet field */
        initiativeRange?(rules: Ruleset): { min: number; max: number };
    };
    stats?: {
        columns: readonly StatColumnsPart[];
        /** Absent = cards show no scores */
        profile?(
            row: StatProfileRow,
            rules?: Pick<Ruleset, 'system'>
        ): StatProfile;
    };
    sheet?: {
        blocks: readonly SheetBlock[];
        /** Resources of the rest block only this system has */
        rest?(ctx: SheetRestCtx): SheetRestPart;
        /** Skills a hero is trained in and rolls, in the order of the sheet; absent means the sheet has no skill section */
        skills?: readonly SystemSkill[];
        /** Whether the classes halve the proficiency bonus on unproficient checks */
        halfProficiency?(classes: readonly HeroClassEntry[]): boolean;
        attackParts?: AttackParts;
    };
    characteristics: {
        /** The `characteristics` column carries system data (otherwise it is dropped on write) */
        persisted: boolean;
        /** Statblock columns that move into `characteristics`; reads come only from `characteristics` (a missing key takes the column default), writes leave the columns to DB defaults */
        columnView?: {
            columns: readonly string[];
            read(row: { characteristics?: unknown }): Record<string, number>;
            write(
                cols: Partial<Record<string, number>>,
                prev: unknown
            ): SystemData;
        };
        defaults(): SystemData | undefined;
        isEmpty(value: unknown): boolean;
        sheetBlock(input: SheetBlockInput): SystemSlot | undefined;
        /** Merges an incoming edit into the stored value; throws ContentError on a conflict */
        reconcile?(
            stored: unknown,
            incoming: unknown,
            ctx: { isDM: boolean; baseline?: unknown }
        ): unknown;
        /** `next`, a whole write of the column, with the keys of `from` this base does not know (state of its modules); absent = its modules keep state in `ext` only */
        keepForeign?(from: unknown, next: SystemData): SystemData;
        /** Drops server-owned fields from the blob of a newly created character */
        initial?(value: SystemData): SystemData;
        redact?(
            value: unknown,
            viewer: { isDM: boolean; isOwner: boolean }
        ): unknown;
    };
    resources?: {
        seed?(characteristics: unknown): PoolValues;
        pools?: readonly ResourcePoolSpec[];
        /** `false`: the system has no temporary hit points, ask `hasTempHp`; no button, no edit and no effect gives them */
        tempHp?: false;
    };
    sheetTest: {
        accepts(body: { kind: string }): boolean;
        /** Validated extra input of a test body; `undefined` rejects it */
        parseExtra?(raw: unknown): SystemData | undefined;
        /** Pool keys a roll with this extra spends; compared for staleness under lock */
        spends?(extra: SystemData | undefined): readonly string[];
        /** Error key when a spent pool changed between the read and the write */
        staleError?(pool: string): string;
        roll(input: SheetTestInput): SheetTestResult;
    };
    rest: RuleSystemRest;
    combat: RuleSystemCombat;
    conditionSet: RuleSystemConditionSet;
    conditions?: RuleSystemConditions;
    /** Ranges of spell ranks, DCs, unit levels and action prices; absent keys are the default ones */
    limits?: SystemLimits;
    /** Absent = no slots, save DCs or upcasting */
    magic?: RuleSystemMagic;
    advancement?: RuleSystemAdvancement;
    /** How stored picks become a hero; absent = no classes, slots or picks, a hero has only what the race and the system's own parts give */
    heroBuild?: RuleSystemHeroBuild;
    equipment?: RuleSystemEquipment;
    traits?: RuleSystemTraits;
    currency?: RuleSystemCurrency;
    /** Journal lines of the system's own log kinds; the first non-null line wins, null falls through to the core */
    characterLog?: {
        describe: readonly ((
            kind: string,
            data: Record<string, unknown>
        ) => LogLine | null)[];
    };
    /** `role` captions what `SystemServer.heroRoles` names; absent when the class columns say it. `archetypes` are what the `archetype` column may hold; absent means a hero has none */
    identity?: {
        alignments?: true;
        role?: TextRef;
        archetypes?: readonly HeroKind[];
    };
    creation?: true;
    /** Campaigns import JSON compendiums; the adapters are `SystemServer.compendium` */
    compendium?: true;
    ext?: SystemExtensions;
    /** A hero has a race */
    lineage?: true;
    attacks: boolean;
    spells?: boolean;
    items: boolean;
    inventory: boolean;
}

export interface BurdenLoad {
    carried: number;
    limit: number;
    /** Load freed per spent unit, by inventory item id */
    perUse: Record<string, number>;
}

export interface ArmourGear {
    ap: Record<string, number>;
    armourOnly?: Record<string, number>;
    flexible?: boolean;
    /** AP of the worn pieces that carry a system-defined mark, per mark and location */
    marks?: Record<string, Record<string, number>>;
    /** Overburden tier of the carried load, 0 = none */
    burden?: number;
    /** Carried load a battle can lighten by spending consumables */
    load?: BurdenLoad;
    /** Shield rating carried, 0 = none */
    shield?: number;
    /** SL lost per skill key from worn armour, negative values */
    testPenalty?: Record<string, number>;
}

export interface UnitBuild {
    fields: SystemSlot;
    attacks: ExtractedAttack[];
}

export interface RuleSystemTraits {
    recipes: readonly Recipe[];
    unitBuild(
        row: { id: string; characteristics?: unknown },
        abilities: readonly ResolvedAbility[],
        rules?: Ruleset
    ): UnitBuild;
    /** Attacks a granted ability gives its holder (ids `granted:<source id>:<n>`) */
    grantedAttacks?(
        abilities: readonly ResolvedAbility[],
        holder: BattleParticipant,
        rules?: Ruleset
    ): ExtractedAttack[];
}

export interface RuleSystemAdvancement {
    talentsOf(row: { characteristics?: unknown }): Record<string, number>;
    talentGroups(
        talents: Record<string, number>,
        featsById: Record<string, FeatEntry>
    ): AbilityGroup[];
}

export type ApplyDamageConsequences =
    typeof import('@/lib/utils/battle/damage/consequences').applyDamageConsequences;

export interface RuleSystemCurrency {
    coins: readonly Coin[];
    value: Record<Coin, number>;
    labelKeys: Record<Coin, string>;
}

export interface BurdenInput {
    rows: {
        id?: string;
        slot: string;
        systemStats: unknown;
        carried?: true;
    }[];
    specials: {
        id?: string;
        artifactId?: string;
        systemStats: unknown;
        quantity: number;
    }[];
    coins: number;
    characteristics: unknown;
    rules: Ruleset;
}

export interface RuleSystemEquipment {
    /** `rules` lets a system drop gear data the edition does not use */
    armourAp(
        equipped: { slot: string; systemStats: unknown }[],
        rules?: Ruleset
    ): ArmourGear;
    /** Overburden tier from everything the character carries, 0 = none */
    burden?(input: BurdenInput): number;
    /** Same input; the load that spent consumables lighten in battle, absent when nothing can */
    burdenLoad?(input: BurdenInput): BurdenLoad | undefined;
}

export type * from '@/lib/utils/rules/systems/types/actions';
export type * from '@/lib/utils/rules/systems/types/attack-hooks';
export type * from '@/lib/utils/rules/systems/types/attacks';
export type * from '@/lib/utils/rules/systems/types/combat';
export type * from '@/lib/utils/rules/systems/types/conditions';
export type * from '@/lib/utils/rules/systems/types/hero';
export type * from '@/lib/utils/rules/systems/types/hit';
export type * from '@/lib/utils/rules/systems/types/limits';
export type * from '@/lib/utils/rules/systems/types/magic';
export type * from '@/lib/utils/rules/systems/types/participant';
export type * from '@/lib/utils/rules/systems/types/sheet';
export type * from '@/lib/utils/rules/systems/types/turn';

/** What the registry hands out: an absent slot is filled with its null object */
export type ResolvedRuleSystem = RuleSystemDefinition & {
    magic: RuleSystemMagic;
};
