import type { TileLayer } from '@/lib/utils/battle/tiles/types';
import type { BattleMapConfig } from '@/types/battle-grid';

export interface BattleMapBrief {
    id: string;
    name: string;
    cols: number;
    rows: number;
    version: number;
    updatedAt: string;
    thumb: string | null;
    thumbnailUrl?: string | null;
}

export interface BattleMapFull extends BattleMapBrief {
    map: Omit<BattleMapConfig, 'walls' | 'bars'>;
    walls: string[];
    bars: string[];
}

export interface BattleMapTileChunks {
    version: number;
    chunks: Partial<Record<TileLayer, Record<string, string>>>;
    /** Only the revealed tiles are in `chunks`; `blocked` = the cells all the tiles of the map block */
    fogged?: { blocked: string[] };
}

export type OpeningKind = 'door' | 'window' | 'bars' | 'portcullis';

export interface MapArtOpening {
    kind: OpeningKind;
    material: string;
    locked?: boolean;
    open?: boolean;
}

export interface MapArtLight {
    id: string;
    x: number;
    y: number;
    radius: number;
    color: string;
    intensity: number;
}

export interface MapArtStamp {
    id: string;
    asset: string;
    x: number;
    y: number;
    rot: number;
    scale: number;
    flip: boolean;
    z: number;
}

export interface MapArtScene {
    v: 1;
    floors: Record<string, string>;
    walls: Record<string, string>;
    openings: Record<string, MapArtOpening>;
    blocked: Record<string, string | null>;
    lights: MapArtLight[];
    ambient: { tint: string; darkness: number };
    stamps: MapArtStamp[];
    /** skip the jagged texture bleed between differing floor materials */
    hardEdges?: boolean;
    /** wall thickness in cells; defaults to 0.25 */
    wallThickness?: number;
}

export interface MapArtRecord {
    scene: MapArtScene | null;
    sceneVersion: number;
    bakedSceneVersion: number | null;
    bakedUrl: string | null;
    bakedAt: string | null;
}

export type ArtMapPatch = Pick<
    BattleMapConfig,
    | 'walls'
    | 'bars'
    | 'doors'
    | 'blocked'
    | 'sightBlocked'
    | 'background'
    | 'backgroundCols'
    | 'backgroundRows'
    | 'gridOffset'
    | 'artBaked'
    | 'lights'
    | 'ambientLight'
>;

export interface MapArtSaveResult {
    brief: BattleMapBrief;
    art: MapArtRecord;
    patch: ArtMapPatch;
}
