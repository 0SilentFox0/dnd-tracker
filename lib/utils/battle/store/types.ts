import type { PrismaClient } from '@prisma/client';

import type { BattleStatus } from '@/lib/constants/battle';
import type { Locale } from '@/lib/i18n/config';
import type { Ruleset } from '@/lib/utils/rules';
import type { ModuleColumns } from '@/lib/utils/rules/systems/columns/participant-columns';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type { AbilityUsageCounter } from '@/types/abilities';
import type {
    BattleParticipant,
    BattlePreparationParticipant,
} from '@/types/battle';
import type { LastCheck } from '@/types/battle/checks';
import type {
    BattleMapConfig,
    BattleMapRef,
    BattleMapState,
    Direction8,
    GridPoint,
    MapBase,
    PendingHit,
} from '@/types/battle/grid';
import type {
    ActionBudgetState,
    AirborneState,
    ForcedActionState,
    IngredientStock,
    RestrictedActionsState,
} from '@/types/battle/participant-state';
import type { BattlePlan } from '@/types/battle/plan';
import type { BattleAudioState } from '@/types/media/audio';

/** A pause the system raised for a decision: `shown` goes to clients, `hidden` stays on the server */
export interface PendingChoice {
    shown: unknown;
    hidden: unknown;
}

export interface BattleSceneState {
    id: string;
    campaignId: string;
    status: BattleStatus;
    round: number;
    turnIndex: number;
    version: number;
    eventSeq: number;
    pendingChoice: PendingChoice | null;
    sceneState?: SystemSlot;
    startedAt: Date | null;
    turnStartedAt?: Date | null;
    completedAt: Date | null;
}

export interface ParticipantColumns extends ModuleColumns {
    id: string;
    sourceType: string;
    sourceId: string;
    side: string;
    controlledBy: string;
    orderIndex: number;
    isPending: boolean;
    extraTurnOf: string | null;
    currentHp: number;
    tempHp: number;
    maxHp: number;
    status: string;
    initiative: number;
    hasUsedAction: boolean;
    hasUsedBonusAction: boolean;
    hasUsedReaction: boolean;
    hasExtraTurn: boolean;
}

export type ParticipantSnapshot = Record<string, unknown>;

type BattleData = BattleParticipant['battleData'];

export interface ParticipantState {
    activeEffects: unknown[];
    abilityUsage?: Record<string, AbilityUsageCounter>;
    pendingExtraActions?: number;
    actionBudget?: ActionBudgetState;
    forcedAction?: ForcedActionState;
    restrictedActions?: RestrictedActionsState;
    position?: GridPoint;
    movementUsed?: number;
    turnStartPosition?: GridPoint;
    returnedThisTurn?: boolean;
    airborne?: AirborneState;
    hazardHitRound?: number;
    zoneHits?: Record<string, number>;
    pendingHits?: PendingHit[];
    dying?: true;
    dormant?: boolean;
    facing?: Direction8;
    escaped?: boolean;
    mazeWakeRound?: number;
    ingredientStock?: IngredientStock;
    ammo?: Record<string, number>;
    reload?: Record<string, number>;
    system?: SystemSlot;
    /** Changes with the module counter it replaces, so both live in the state */
    strikeBacks?: number;
    lastCheck?: LastCheck;
    pendingChecks?: BattleData['pendingChecks'];
    settledChecks?: BattleData['settledChecks'];
    turnResume?: BattleData['turnResume'];
    turnPausedAt?: number;
    extraTurnRound?: number;
    mechanicsTurnRound?: number;
    regenRound?: number;
    scales?: BattleParticipant['battleData']['scales'];
    spellSlotsCurrent: Record<string, number>;
}

export interface StoredParticipant {
    columns: ParticipantColumns;
    snapshot: ParticipantSnapshot;
    state: ParticipantState;
    snapshotHash: string;
}

export interface NewBattleEvent {
    type: string;
    round: number;
    actorId?: string | null;
    targets?: unknown[];
    details?: Record<string, unknown>;
    hpChanges?: unknown[];
    resultText: string;
}

export interface StoredBattleEvent
    extends Required<Omit<NewBattleEvent, 'actorId'>> {
    seq: number;
    actorId: string | null;
}

export interface BattleMeta {
    name: string;
    description: string | null;
    setup: BattlePreparationParticipant[];
    friendlyFire: boolean;
    rules: Ruleset;
    critChoiceByDm: boolean;
    /** Everybody with the role of the DM */
    dmUserIds?: string[];
    /** effective map: library edges of the pinned version minus removed edges */
    map: BattleMapConfig | null;
    mapRef?: BattleMapRef | null;
    mapState?: BattleMapState | null;
    /** walls/bars before the removed edges are subtracted: own ones of an inline map, or the library's (shared cache: never edit, store or send) */
    mapBase?: MapBase | null;
    audio?: BattleAudioState | null;
    plan?: BattlePlan | null;
    turnTimerSeconds?: number | null;
    createdAt: Date;
}

export type HistoryChange = { cancelFromSeq: number } | { clear: true };

export interface LoadedBattle {
    scene: BattleSceneState;
    meta: BattleMeta;
    participants: BattleParticipant[];
    pending: BattleParticipant[];
    isDM: boolean;
    /** What the database holds, set when an upgrade on load changed something: a save compares with it, not with the upgraded view */
    stored?: {
        participants: BattleParticipant[];
        pending: BattleParticipant[];
        sceneState?: SystemSlot;
    };
}

export type ScenePatch = Partial<
    Pick<
        BattleSceneState,
        | 'status'
        | 'round'
        | 'turnIndex'
        | 'pendingChoice'
        | 'startedAt'
        | 'turnStartedAt'
        | 'completedAt'
    >
> & {
    map?: BattleMapConfig | null;
    mapState?: BattleMapState | null;
    /** map-update: re-pin the battle to another library version */
    plan?: BattlePlan | null;
    mapRef?: BattleMapRef;
    rules?: Ruleset;
    /** Absent = unchanged, null = erased */
    sceneState?: SystemSlot | null;
};

export interface BattleMutationOutcome {
    scene?: ScenePatch;
    participants: BattleParticipant[];
    pending: BattleParticipant[];
    events: NewBattleEvent[];
    history?: HistoryChange;
    /** the mutation deliberately changed the turn order (initiative roll / manual reorder) */
    reordered?: boolean;
    /** Set by the start: the sheets behind the new participants as they were read */
    heroesRead?: { id: string; updatedAt: Date }[];
}

export interface BattleDelta {
    battleId: string;
    version: number;
    scene: Pick<
        BattleSceneState,
        'status' | 'round' | 'turnIndex' | 'pendingChoice' | 'turnStartedAt'
    > & { sceneState?: SystemSlot };
    upserted: BattleParticipant[];
    fullIds: string[];
    removed: string[];
    events: StoredBattleEvent[];
}

export type BattleWrite = { logLocale: Locale };

export type BattleDb = Pick<
    PrismaClient,
    | 'battleScene'
    | 'battleParticipant'
    | 'battleEvent'
    | 'battleSnapshot'
    | '$transaction'
    | '$queryRaw'
    | '$executeRaw'
>;
