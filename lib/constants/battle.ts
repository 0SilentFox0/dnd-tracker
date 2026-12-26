import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import { MAX_DURATION_ROUNDS } from '@/lib/constants/duration';
import { MAP_ART_LIMITS } from '@/lib/constants/map-art/limits';
import { clamp } from '@/lib/utils/common/clamp';
import type { BattleMapConfig } from '@/types/battle/grid';

export const CONDITION_LIMITS = {
    rounds: MAX_DURATION_ROUNDS,
    dc: 40,
    /** Bound of a levelled condition in stored data; a system may stop earlier (`form.maxLevels`) */
    levels: 6,
} as const;

export const TURN_TIMER_RANGE = [10, 600] as const;

export const DEFAULT_TURN_TIMER_SECONDS = 60;

export const clampTurnTimer = (seconds: number | null): number =>
    clamp(seconds ?? DEFAULT_TURN_TIMER_SECONDS, TURN_TIMER_RANGE[0], TURN_TIMER_RANGE[1]);

export const AttackType = {
    MELEE: 'melee',
    RANGED: 'ranged',
} as const;

export type AttackType = (typeof AttackType)[keyof typeof AttackType];

export const ParticipantSide = {
    ALLY: 'ally',
    ENEMY: 'enemy',
} as const;

export type ParticipantSide =
    (typeof ParticipantSide)[keyof typeof ParticipantSide];

export const CombatStatus = {
    ACTIVE: 'active',
    UNCONSCIOUS: 'unconscious',
    DEAD: 'dead',
} as const;

export type CombatStatusType = (typeof CombatStatus)[keyof typeof CombatStatus];

export const EffectMarker = {
    IMMOBILIZED: 'immobilized',
    SKIP_ACTION: 'skip_action',
    NO_REACTION: 'no_reaction',
    NO_FREE_ATTACKS: 'no_free_attacks',
    NO_BONUS_ACTION: 'no_bonus_action',
    ACTION_OR_BONUS: 'action_or_bonus',
    ONE_ATTACK: 'one_attack',
    DISENGAGED: 'disengaged',
    HIDDEN: 'hidden',
} as const;

export type EffectMarker = (typeof EffectMarker)[keyof typeof EffectMarker];

export const BattleStatus = {
    PREPARED: 'prepared',
    ACTIVE: 'active',
    COMPLETED: 'completed',
} as const;

export type BattleStatus = (typeof BattleStatus)[keyof typeof BattleStatus];

// prepared too: otherwise players without Pusher will not see the battle start.
export const POLLED_BATTLE_STATUSES: readonly BattleStatus[] = [
    BattleStatus.PREPARED,
    BattleStatus.ACTIVE,
];

export const BATTLE_SNAPSHOT_RETENTION_DAYS = 90;

export const DM_ACTOR = {
    actorId: 'dm',
    actorName: '',
    actorSide: ParticipantSide.ALLY,
} as const;

// service actors persist an empty name; the UI translates by actorId
export const SYSTEM_ACTOR = {
    actorId: 'system',
    actorName: '',
    actorSide: ParticipantSide.ALLY,
} as const;

export const BattleActionType = {
    ATTACK: 'attack',
    SPELL: 'spell',
    BONUS_ACTION: 'bonus_action',
    ABILITY: 'ability',
    END_TURN: 'end_turn',
    SKIP_TURN: 'skip_turn',
} as const;

export const BATTLE_CONSTANTS = {
    MIN_DAMAGE: 0,

    MAX_RESISTANCE: 1.0,

    MIN_RESISTANCE: 0,

    DEFAULT_RESISTANCE_PERCENT: 50,

    MIN_HP_PERCENT: 0,

    MAX_HP_PERCENT: 100,

    PERCENT_DIVISOR: 100,

    RESISTANCE_PERCENT_CAP: 100,

    FRACTION_TO_PERCENT: 100,
} as const;

export const ParticipantSourceType = {
    CHARACTER: 'character',
    UNIT: 'unit',
} as const;

export type ParticipantSourceTypeValue =
    (typeof ParticipantSourceType)[keyof typeof ParticipantSourceType];

export const COUNTER_WINDOW_MS = 10_000;

export const COUNTER_NUDGE_DM_MS = 2_000;

export const COUNTER_NUDGE_MEMBER_MS = 5_000;

export const BATTLE_VERSION_ONLY_PARAM = 'versionOnly';

export const BATTLE_LOG_RECENT_EVENTS = 10;

export const BATTLE_LOG_PAGE_SIZE = 50;

export const BATTLE_LOG_PAGE_MAX = 100;

// how many actions back a rollback can reach: each needs the stored state from before it
export const BATTLE_SNAPSHOTS_KEPT_WHILE_RUNNING = 100;

export const BATTLE_SNAPSHOTS_KEPT_AFTER_COMPLETE = 20;

export const battleSnapshotsKept = (status: BattleStatus): number =>
    status === BattleStatus.COMPLETED
        ? BATTLE_SNAPSHOTS_KEPT_AFTER_COMPLETE
        : BATTLE_SNAPSHOTS_KEPT_WHILE_RUNNING;

/** Writes the rendered log into `resultText` so a rollback to pre-`log` code still shows text; see STATUS. */
export const BATTLE_LOG_TEXT_FALLBACK = true;

export const RECHARGE_THRESHOLDS = [4, 5, 6] as const;

export type RechargeThreshold = (typeof RECHARGE_THRESHOLDS)[number];

export const isRecharge = (value: unknown): value is RechargeThreshold =>
    (RECHARGE_THRESHOLDS as readonly unknown[]).includes(value);

export const MIN_CRIT_ON = 2;

export const FIRE_WAVE_NO_MAP_VICTIMS = 2;

export const AURA_RADIUS_CELLS = 2;

// single-target spells widened by an ability (spellTargeting area) aim as a circle on the map; "all" hits the whole side
export const SKILL_AREA_RADIUS_FEET = 10;

export const DEFAULT_MAP_BACKGROUND = '/battle-maps/nicolas-tomb.webp';

export const DEFAULT_HAZARD_DICE = '1d6';

export const DEFAULT_HAZARD_DAMAGE_TYPE = 'fire';

export const HAZARD_DICE_PATTERN = /^\d{1,2}d\d{1,3}([+-]\d{1,3})?$/;

export const DEFAULT_BATTLE_MAP = {
    cols: 20,
    rows: 12,
    background: null,
    opacity: 0.35,
} as const satisfies BattleMapConfig;

export const MAZE_DIFFICULTIES = ['easy', 'medium', 'hard'] as const;

export const MAZE_MARK_SYMBOLS = [
    'arrow-n',
    'arrow-e',
    'arrow-s',
    'arrow-w',
    'cross',
    'skull',
    'star',
] as const;

export const MAP_EDGES_PER_OP = 400;

export const EDGE_WALL_WIDTH = 10;

export const MAZE_SHAPES = [
    'square',
    'circle',
    'diamond',
    'cross',
    'ring',
    'octagon',
] as const;

export const MAZE_LIMITS = {
    minSide: 8,
    maxSide: 40,
    wallEdgesPerOp: 400,
    fogCellsPerOp: 400,
    teleportPairs: 10,
    fogPatches: 20,
    lookZones: 12,
    lookPaintChunks: 9,
    lookLights: 24,
    lightRadius: 12,
    emissiveLightRadius: 2,
    emissiveLights: 48,
} as const;

/** A maze is at most 40 cells a side; a map outside the mode may be of any size and take the lamps of its art. */
export const LOOK_LIMITS = {
    ...MAZE_LIMITS,
    lookLights: MAP_ART_LIMITS.lights,
    lookPaintChunks: Math.ceil(MAP_LIMITS.tileMaxSide / MAP_LIMITS.chunk) ** 2,
} as const;

export const LOOK_WALL_THICKNESS = 0.125;

export const MAZE_PLAYER_WINDOW = 20;

export const MAZE_LIGHT_PRESETS = {
    torch: { radius: 5, color: '#ffb347', intensity: 0.9, flicker: 0.7 },
    lantern: { radius: 7, color: '#ffe9a8', intensity: 0.85, flicker: 0.15 },
    moon: { radius: 9, color: '#a8c8ff', intensity: 0.7, flicker: 0 },
} as const;

export const LOOK_LIGHT_PRESETS = MAZE_LIGHT_PRESETS;

export const HERO_TORCH_CELLS = 2;

export const BATTLE_SELECT_TRIGGER_CLASS =
    'min-w-40 border border-white/20 px-2 text-[var(--ink)] shadow-none data-[size=default]:h-10 dark:bg-black/30';
