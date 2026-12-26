import type { z } from 'zod';

import { BattleStatus, type CombatStatusType } from '@/lib/constants/battle';
import { type CampaignRoleValue } from '@/lib/constants/campaign/campaigns';
import type {
    abilityActionSchema,
    attackBodyInputSchema,
    auraZoneSchema,
    bonusActionSchema,
    castSpellInputSchema,
    critChoiceSchema,
    mapBackgroundBodySchema,
    mapDoorToggleSchema,
    mapEdgeRemoveSchema,
    mapFogSchema,
    mapLightSchema,
    mapMotionSchema,
    mapMoveColorSchema,
    mapTerrainSchema,
    mapUpdateSchema,
    mapWallsSchema,
    mapWeatherSchema,
    mazeActionSchema,
    mazeMarkSchema,
    moveSchema,
    patchParticipantSchema,
    zoneMoveSchema,
} from '@/lib/schemas/battle/battles';
import type { sensorMoveSchema } from '@/lib/schemas/battle/sensors';
import type { mapLookBodySchema } from '@/lib/schemas/maps/look-parts';
// Battles API
import type { MapModeKey } from '@/lib/utils/battle/modes';
import type { BattleKnowledge } from '@/lib/utils/battle/view/redaction/knowledge';
import type { Ruleset } from '@/lib/utils/rules';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import type {
    BattleParticipant,
    BattlePreparationParticipant,
} from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type {
    BattleMapConfig,
    BattleMapRef,
    BattleMapState,
    DoorState,
    MapLight,
    MapLook,
    MapStateDelta,
    MazeConfig,
    RecordDiff,
    SpellSensor,
    SpellZoneRuntime,
    TerrainDiff,
    WallSegment,
} from '@/types/battle/grid';
import type { BattlePlan } from '@/types/battle/plan';
import type { BattleAudioState } from '@/types/media/audio';

export interface BattleScene {
    id: string;
    campaignId: string;
    name: string;
    description?: string;
    status: BattleStatus;
    participants: BattlePreparationParticipant[];
    currentRound: number;
    currentTurnIndex: number;
    initiativeOrder: BattleParticipant[];
    /** The server projected enemy stats for this viewer: exact numbers are never in the cache */
    redacted?: true;
    rules: Ruleset;
    pendingSummons?: BattleParticipant[];
    battleLog: BattleAction[];
    createdAt: string;
    startedAt?: string;
    turnTimerSeconds?: number | null;
    turnStartedAt?: string;
    completedAt?: string;
    campaign?: {
        id: string;
        friendlyFire: boolean;
    };
    userRole?: CampaignRoleValue;
    isDM?: boolean;
    version?: number;
    battleLogMode?: 'append';
    battleLogCancelledFrom?: number;
    /** Public part of a pause the system is waiting on; its shape belongs to the system */
    pendingChoice?: unknown;
    system?: SystemSlot;
    map?: BattleMapConfig | null;
    mapRef?: BattleMapRef;
    mapState?: BattleMapState;
    audio?: BattleAudioState | null;
    knowledge?: BattleKnowledge;
    /** DM only: never in the public scene */
    plan?: BattlePlan | null;
    planHold?: boolean;
    /** DM only: whose heroes are the DM's; players get 'dm' as the owner */
    dmUserIds?: string[];
}

export type BattleParticipantPatch = {
    id: string;
    /** The party lost sight of it: its cell goes, `battleData` cannot say that a field is gone */
    unplaced?: true;
    /** Fields of `battleData` that are gone */
    cleared?: string[];
} & {
    [K in keyof BattleParticipant]?: Partial<BattleParticipant[K]>;
};

export interface EdgeDiff {
    add: string[];
    remove: string[];
}

export interface ClientBattleDelta {
    battleId: string;
    version: number;
    scene: {
        status: BattleScene['status'];
        round: number;
        turnIndex: number;
        pendingChoice: unknown;
        system?: SystemSlot | null;
        startedAt?: string | null;
        turnStartedAt?: string | null;
        completedAt?: string | null;
        map?: BattleMapConfig | null;
        /** `null` removes the key */
        look?: MapLook | null;
        lights?: MapLight[] | null;
        /** Lamps taken out by their old place and put in at their new one; `lights` when their order changed */
        lamps?: { add: [number, MapLight][]; remove: number[] };
        terrain?: TerrainDiff;
        spellZones?: RecordDiff<SpellZoneRuntime>;
        sensors?: RecordDiff<SpellSensor>;
        wallSegments?: RecordDiff<WallSegment>;
        walls?: EdgeDiff;
        bars?: EdgeDiff;
        blocked?: EdgeDiff;
        sightBlocked?: EdgeDiff;
        doors?: RecordDiff<DoorState>;
        mapState?: MapStateDelta;
        mapRef?: BattleMapRef;
        maze?: Partial<Omit<MazeConfig, 'walls'>>;
        planHold?: boolean;
    } & Partial<Record<Exclude<MapModeKey, 'maze'>, unknown>>;
    upserted: BattleParticipant[];
    patched?: BattleParticipantPatch[];
    removed: string[];
    order?: string[];
    pending?: BattleParticipant[];
    setup?: BattlePreparationParticipant[];
    log: BattleAction[];
    cancelledFrom?: number;
    knowledge?: BattleKnowledge;
    /** DM audience only: stripped from the public delta */
    plan?: BattlePlan | null;
    /** DM audience only: fired/pending without triggers, when only the state changed */
    planState?: BattlePlan['state'];
    redacted?: true;
    /** Public frame only: players whose own view changed in a way it does not tell, so they ask for the scene */
    personal?: string[];
}

export interface BattleEventsPage {
    events: BattleAction[];
    hasMore: boolean;
}

export interface BattleSummaryHero {
    participantId: string;
    name: string;
    avatar?: string;
    damageDealt: number;
    healingDone: number;
    kills: number;
    damageTaken: number;
    status: CombatStatusType;
}

export interface BattleSummary {
    outcome: 'victory' | 'defeat' | null;
    rounds: number;
    heroes: BattleSummaryHero[];
}

export interface BattleVersion {
    version: number;
}

export interface BattleRefetchSignal {
    battleId: string;
    version: number;
    refetch: true;
    redacted?: true;
}

export interface BattleMutationResponse<R = Record<string, unknown>> {
    delta: ClientBattleDelta;
    response?: R;
}

export type AttackData = Omit<
    z.input<typeof attackBodyInputSchema>,
    'damageRolls'
> & { damageRolls: number[] };

export type CritChoiceData = z.infer<typeof critChoiceSchema>;

export type BonusActionData = z.infer<typeof bonusActionSchema>;

export type AuraZoneData = z.infer<typeof auraZoneSchema>;

export type ZoneMoveData = z.infer<typeof zoneMoveSchema>;

export type SensorMoveData = z.infer<typeof sensorMoveSchema>;

export type MoveParticipantData = z.infer<typeof moveSchema>;

export type MapTerrainData = z.infer<typeof mapTerrainSchema>;

export interface MapTerrainResponse {
    skipped: string[];
}

export type MazeActionData = z.infer<typeof mazeActionSchema>;

export type MazeMarkData = z.infer<typeof mazeMarkSchema>;

export type MapBackgroundData = z.infer<typeof mapBackgroundBodySchema>;

export type MapWallsData = z.infer<typeof mapWallsSchema>;

export type MapEdgeRemoveData = z.infer<typeof mapEdgeRemoveSchema>;

export type MapFogData = z.infer<typeof mapFogSchema>;

export type MapDoorToggleData = z.infer<typeof mapDoorToggleSchema>;

export type MapUpdateData = z.infer<typeof mapUpdateSchema>;

export type MapLightData = z.infer<typeof mapLightSchema>;

export type MapLookData = z.infer<typeof mapLookBodySchema>;

export type MapWeatherData = z.infer<typeof mapWeatherSchema>;

export type MapMotionData = z.infer<typeof mapMotionSchema>;

export type MapMoveColorData = z.infer<typeof mapMoveColorSchema>;

export type AbilityActionData = z.infer<typeof abilityActionSchema>;

export type PatchParticipantData = z.infer<typeof patchParticipantSchema>;

export type ChannelData = {
    participantId: string;
    roll?: number;
    serverRoll?: true;
};

export type SpellCastData = Omit<
    z.input<typeof castSpellInputSchema>,
    'targetIds' | 'diceRolls'
> & { targetIds: string[]; diceRolls: number[] };

// Skill Trees API

export type CampaignRouteContext = { params: Promise<{ id: string }> };

export type CharacterRouteContext = {
    params: Promise<{ id: string; characterId: string }>;
};

/** The answer of a battle PATCH: only the fields it gave a new value, `null` removes one */
export interface BattleRecordPatch {
    id: string;
    version: number;
    changed: {
        [K in
            | 'name'
            | 'description'
            | 'participants'
            | 'turnTimerSeconds']?: NonNullable<BattleScene[K]> | null;
    } & { startZones?: BattleMapConfig['startZones'] | null };
}
