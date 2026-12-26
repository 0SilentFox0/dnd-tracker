import type { AbilityKey } from '@/lib/constants/abilities';
import type { UnitFromPrisma } from '@/lib/utils/battle/types/participant';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { BattleParticipant } from '@/types/battle';
import type {
    CharacterResources,
    StoredCharacterState,
} from '@/types/characters/state';

export interface ParticipantRefs {
    [key: string]: unknown;
}

export interface CharacterPartRow extends Record<AbilityKey, number> {
    level: number;
    armorClass: number;
    primaryAbility?: string | null;
    archetype?: string | null;
    characteristics?: unknown;
}

export type UnitPartRow = UnitFromPrisma;

export interface ParticipantPartCtx<R> {
    row: R;
    rules: Ruleset;
    refs: ParticipantRefs;
}

/** A builder step: base first, then modules; runs before passives are baked */
export type ParticipantPart<R> = (
    p: BattleParticipant,
    ctx: ParticipantPartCtx<R>
) => BattleParticipant;

export interface StoredPartCtx {
    stored: StoredCharacterState;
    rules: Ruleset;
}

/** What the saved sheet puts into a participant at battle start */
export type StoredPart = (
    p: BattleParticipant,
    ctx: StoredPartCtx
) => BattleParticipant;

export interface PersistOutcome {
    resources: CharacterResources;
    /** The sheet's inspiration was spent in this battle */
    clearInspiration?: true;
}

export interface PersistPartCtx {
    participant: BattleParticipant;
    rules: Ruleset;
}

/** What a participant writes back to the sheet when the battle ends: absolute values, a sum is a `PersistAddition` */
export type PersistPart = (
    ctx: PersistPartCtx,
    acc: PersistOutcome
) => PersistOutcome;

export interface AdditionState {
    resources: CharacterResources;
    /** The part's own memory between completions and rollbacks, kept in the battle's settlement; absent means none */
    record?: unknown;
}

/** A write that adds to the sheet. The core stores `record` without reading it, so complete → rollback → complete adds once. */
export interface PersistAddition {
    /** Key of `record` in the settlement */
    key: string;
    /** Completion: adds what the battle earned, less what an undone completion left on the sheet */
    add(ctx: PersistPartCtx, state: AdditionState): AdditionState;
    /** Rollback: takes back what the sheet still has and remembers the rest; a damaged record takes nothing */
    takeBack(state: AdditionState): AdditionState;
}

/** Upgrade-on-read/backfill: rewrites a stored `battleData` from an older state shape to the current one */
export type StateUpgrade = (
    battleData: BattleParticipant['battleData']
) => BattleParticipant['battleData'];

/** A pre-ext stored shape a module still reads as a fallback; active-battles-report counts it until the fallback can go */
export interface LegacyShape {
    id: string;
    present(row: {
        snapshot: unknown;
        slot: SystemSlot | undefined;
        /** Values of the module columns (`participantColumns`), as stored */
        columns: Record<string, unknown>;
    }): boolean;
    /** Backfill step: copies the legacy value out of the stored snapshot into `state`; the snapshot itself stays untouched */
    upgrade?(
        battleData: BattleParticipant['battleData'],
        snapshot: unknown
    ): BattleParticipant['battleData'];
}

export type SlotScope = 'abilities' | 'battle';

/** What a viewer without exact stats may see of a participant's own slot; `slot` already lacks `ext` (`full` still has it) and slots of other keys pass through */
export type SlotRedactor = (
    slot: SystemSlot,
    scope: SlotScope,
    full?: SystemSlot
) => SystemSlot;

export interface RuleSystemParticipant {
    /** Written to `abilities.damageModel` of class-mode heroes and statblock monsters; absent means no tag */
    damageModel?: string;
    redactSlot?: readonly SlotRedactor[];
    upgradeState?: readonly StateUpgrade[];
    legacyShapes?: readonly LegacyShape[];
    /** A base without `sheetScores` here has heroes with no level, scores or armour class in battle */
    fromCharacter?: readonly ParticipantPart<CharacterPartRow>[];
    /** True for a unit row carrying this base's statblock; absent means no unit has one */
    unitStatblock?: (unit: Pick<UnitPartRow, 'cr'>) => boolean;
    fromUnit?: readonly ParticipantPart<UnitPartRow>[];
    /** Stored resources this base alone keeps; run before charges and hit points are put back */
    restore?: readonly StoredPart[];
    fromStored?: readonly StoredPart[];
    persist?: readonly PersistPart[];
    /** Run also when the campaign's `persistResources` is off; they may only touch keys that must survive the battle */
    persistAdded?: readonly PersistAddition[];
}
