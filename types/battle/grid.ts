import type { AbilityKey } from '@/lib/constants/abilities';
import type { ParticipantSide } from '@/lib/constants/battle';
import {
    type MAZE_DIFFICULTIES,
    type MAZE_MARK_SYMBOLS,
    type MAZE_SHAPES,
} from '@/lib/constants/battle';
import type { LightLevel } from '@/lib/constants/battle/light';
import type { MapBiome } from '@/lib/constants/battle/map-biomes';
import type { WEATHER_KINDS } from '@/lib/constants/battle/weather';
import type { FxImpact } from '@/lib/utils/battle/fx';
import type { GridWindow } from '@/lib/utils/battle/grid/grid-window';
import type { ModeView } from '@/lib/utils/battle/modes/types';
import type { ZoneTrigger } from '@/lib/utils/spells/model/schema';
import type { ActiveEffect } from '@/types/battle';

export interface StartRect {
    x: number;
    y: number;
    w: number;
    h: number;
}

export interface GridPoint {
    x: number;
    y: number;
}

export type Direction8 = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';

export type MazeDifficulty = (typeof MAZE_DIFFICULTIES)[number];

export type MazeMarkSymbol = (typeof MAZE_MARK_SYMBOLS)[number];

export interface MazeMark {
    symbol: MazeMarkSymbol;
    color: string;
    by: string;
}

export interface IllusionDisguise {
    name: string;
    avatar?: string;
    unitId?: string;
}

export interface IllusionPair {
    a: string;
    b: string;
    aSees: IllusionDisguise;
    bSees: IllusionDisguise;
}

export interface IllusionGroup {
    heroes: Array<{ id: string; disguise: IllusionDisguise }>;
}

export type MazeShape = (typeof MAZE_SHAPES)[number];

export interface MapLookZone {
    rect: { x: number; y: number; w: number; h: number };
    floor: number;
}

export interface MapLight {
    x: number;
    y: number;
    radius: number;
    color: string;
    intensity: number;
    flicker: number;
}

export interface MapLook {
    floor: number;
    wall: string;
    zones?: MapLookZone[];
    paint?: Record<string, string>;
    lights?: MapLight[];
}

export interface MazeConfig {
    shape?: MazeShape;
    look?: MapLook;
    walls: string[];
    /** hero start-zone cell keys; absent = the map edge */
    starts?: string[];
    exit: GridPoint | null;
    difficulty: MazeDifficulty;
    teleports: [GridPoint, GridPoint][];
    fog: string[];
    marks: Record<string, MazeMark>;
    dark: boolean;
    moved?: boolean;
    /** re-place every participant inside the maze on start, ignoring earlier positions */
    placeAll?: boolean;
    illusionSwap?: { pairs?: IllusionPair[]; groups?: IllusionGroup[] };
    /** Only in what a player gets, never stored: there is an exit the party does not see */
    exitUnseen?: boolean;
    /** Only in what a player gets, never stored: teleport cells in sight, without where they lead */
    runes?: GridPoint[];
}

export type TemplateShape =
    | 'circle'
    | 'cube'
    | 'cone'
    | 'line'
    | 'cross'
    | 'emanation';

export interface SpellTemplate {
    shape: TemplateShape;
    size: number;
    hollow?: boolean;
    /** 5e: euclidean disk rather than the legacy square */
    exact?: boolean;
}

export type MapMotionAxis = 'x' | 'y';

export interface MapMotion {
    axis: MapMotionAxis;
    speed: number;
}

export type WeatherKind = (typeof WEATHER_KINDS)[number];

export type GridKind = 'square' | 'hex';

export interface BattleMapConfig {
    gridType?: GridKind;
    biome?: MapBiome;
    cols: number;
    rows: number;
    background: string | null;
    source?: {
        url: string;
        attribution: string;
        license: 'CC-BY-SA-4.0';
    };
    opacity: number;
    startZones?: { ally: StartRect[]; enemy: StartRect[] };
    /** `startZones` of a running battle, given back by a reset */
    drawnStartZones?: { ally: StartRect[]; enemy: StartRect[] };
    blocked?: string[];
    sightBlocked?: string[];
    terrain?: Record<string, TerrainCell>;
    spellZones?: Record<string, SpellZoneRuntime>;
    sensors?: Record<string, SpellSensor>;
    wallSegments?: Record<string, WallSegment>;
    backgroundCols?: number;
    backgroundRows?: number;
    artBaked?: boolean;
    terrainBaked?: boolean;
    terrainAnimUrl?: string | null;
    plainGrid?: true;
    gridOffset?: { x: number; y: number };
    maze?: MazeConfig | null;
    look?: MapLook;
    lights?: MapLight[];
    walls?: string[];
    bars?: string[];
    doors?: Record<string, DoorState>;
    weather?: WeatherKind | null;
    ambientLight?: LightLevel;
    motion?: MapMotion | null;
    moveColor?: string;
}

export interface DoorState {
    open: boolean;
    locked?: boolean;
}

export type FogMode = 'off' | 'reveal' | 'vision';

export type RevealedRun = readonly [y: number, startX: number, endX: number];

export interface FogState {
    mode: FogMode;
    revealed: RevealedRun[];
    visionRadius: number;
}

export interface BattleMapState {
    removedEdges: string[];
    doors: Record<string, DoorState>;
    fog?: FogState;
}

export interface MapStateDelta {
    removed?: { add: string[]; remove: string[] };
    doors?: Record<string, DoorState | null>;
    fog?: {
        mode?: FogMode;
        visionRadius?: number;
        revealed?: { add: RevealedRun[]; remove: RevealedRun[] };
    };
}

export interface MapBase {
    walls?: string[];
    bars?: string[];
}

export interface BattleMapRef {
    mapId: string;
    version: number;
}

export type TerrainKind =
    | 'wall'
    | 'barrier'
    | 'hazard'
    | 'difficult'
    | 'feature';

export interface AnchoredZoneState {
    casterId: string;
    spellId: string;
    spellName: string;
    dc?: number;
    radiusFeet: number;
    side: 'enemies' | 'allies' | 'all';
    excludeBearer?: boolean;
    onEnter?: ZoneTrigger;
    onTurnStart?: ZoneTrigger;
    onTurnEnd?: ZoneTrigger;
    endsWhenStartOutside?: boolean;
    suppress?: 'magic';
    attackBonus?: number;
    dice?: string;
}

export interface PendingHit {
    id: string;
    targetId: string;
    atRound: number;
    amount: number;
    damageType: string;
    spellName: string;
    school: string | null;
}

export interface SpellSensor {
    casterId: string;
    spellId: string;
    spellName: string;
    kind: 'sight' | 'tokens';
    anchor: { cell: GridPoint } | { participantId: string };
    /** cells */
    radius: number;
    untilRound: number;
    /** remoteSensor: drawn and movable */
    eye?: true;
    move?: { feet: number; by: 'action' | 'bonusAction' };
    tokenIds?: string[];
    concentrationOf?: { casterId: string; castId: string };
}

export interface SpellZoneRuntime {
    casterId: string;
    /** Only in what a player gets: the side of a caster the party does not see */
    casterSide?: ParticipantSide;
    spellId: string;
    spellName: string;
    dc?: number;
    side: 'enemies' | 'all';
    dice?: string;
    centre?: GridPoint;
    triggers: {
        onEnter?: ZoneTrigger;
        onTurnStart?: ZoneTrigger;
        onExit?: ZoneTrigger;
    };
    untilRound?: number;
    concentrationOf?: { casterId: string; castId: string };
    offsets?: GridPoint[];
    castRound?: number;
    move?: {
        feet: number;
        by: 'action' | 'bonusAction' | 'drift' | 'free';
        steer?: true;
        carry?: true;
    };
    steerDir?: { dx: number; dy: number };
    movedRound?: number;
    onTurnEnd?: ZoneTrigger;
    onRound?: Array<{ round: number } & ZoneTrigger>;
    onMove?: { perFeet: number } & ZoneTrigger;
    barrier?: {
        blocks: 'enter' | 'exit' | 'both';
        who: 'enemies' | 'all' | { tags: string[] };
        test?: { test: string; difficulty?: string; exceptTags?: string[] };
    };
    blocksMissiles?: { groups: string[] };
    blocksTeleport?: {
        dir: 'in' | 'out' | 'both';
        save?: AbilityKey;
        who?: { tags: string[] };
    };
    blocksSpells?: { maxLevel?: number };
    hidden?: true;
    sustainable?: true;
    consumeOnFire?: true;
    suppress?: 'magic';
    gas?: true;
    burnsOn?: Array<'fire'>;
    illusion?: { study: 'investigation' };
    seenThroughBy?: string[];
    revealOnTrigger?: true;
}

export interface WallSegment {
    ac: number;
    hp: number;
    maxHp: number;
    cells: string[];
    mods: {
        vulnerable?: string[];
        resistant?: string[];
        immune?: string[];
    };
    zoneId?: string;
    untilRound?: number;
    remnant?: true;
}

export interface TerrainDamage {
    dice?: string;
    amount?: number;
    type: string;
    spellId?: string;
    casterId?: string;
    concentrationOf?: { casterId: string; castId: string };
}

export interface TerrainCell {
    kind: TerrainKind;
    origin?: 'art';
    label?: string;
    untilRound?: number;
    damage?: TerrainDamage;
    difficult?: true;
    obscured?: true;
    light?: LightLevel;
    lightTier?: number;
    blocksSight?: true;
    seeThrough?: true;
    blocksFire?: true;
    cover?: 'half' | 'threeQuarters';
    segmentId?: string;
    zoneId?: string;
    /** Who put the cell, only where the zone has no record; never sent to a player */
    casterId?: string;
}

export interface RecordDiff<T> {
    set?: Record<string, T>;
    removed?: string[];
}

export interface TerrainDiff {
    set?: { cell: TerrainCell; keys: string[] }[];
    removed?: string[];
}

export type BattleMapMark =
    | 'move'
    | 'move-danger'
    | 'target'
    | 'invalid-target'
    | 'template'
    | 'pick'
    | 'picked';

export interface MapReach {
    search: {
        cost: Map<string, number>;
        parent: Map<string, GridPoint>;
    };
    steps: Map<string, { anchor: GridPoint }>;
    moverId: string;
}

export interface PathPreview {
    from: GridPoint;
    path: GridPoint[];
    cost: number;
    feet: number;
    metres: number;
    /** Price of the moves the walk would buy, in actions */
    actions?: number;
}

export interface BattleMapView {
    camera?: { follow: boolean; selfId: string | null; isDM?: boolean };
    selectedId?: string | null;
    currentId?: string | null;
    marks?: Map<string, BattleMapMark | number>;
    range?: GridWindow | null;
    rangeCasterId?: string;
    reach?: MapReach | null;
    pathPreview?: PathPreview | null;
    trajectory?: {
        fromId: string;
        targetId: string;
        to: GridPoint;
        kind: 'melee' | 'ranged';
        cover?: string[];
    } | null;
    aim?: GridPoint | null;
    pulseFrom?: GridPoint | null;
    hud?: Map<string, { exact: boolean }>;
    /** no HP bar / hover tip on tokens (setup previews of filler participants) */
    hideHud?: boolean;
    returnId?: string | null;
    pendingStroke?: ReadonlySet<string>;
    round?: number;
    impactFor?: (participantId: string) => FxImpact | null;
    effects?: ReadonlyMap<string, readonly ActiveEffect[]>;
    mode?: ModeView | null;
    cellFeet?: number;
    zones?: { ally: StartRect[]; enemy: StartRect[] };
}

export interface BattleMapActions {
    onCellClick?: (p: GridPoint) => void;
    onCellHover?: (p: GridPoint | null) => void;
    onTokenClick?: (id: string) => void;
    onStroke?: (cells: GridPoint[]) => void;
    onReturn?: () => void;
}
