import type { BakedMap, PictureSubject } from '@/lib/utils/canvas/terrain/preview/picture';
import type { SettlementSwatchId } from '@/lib/utils/canvas/terrain/settlement/preview/swatches';
import type { PaintedWater, WaterField, WaterSource } from '@/lib/utils/canvas/terrain/settlement/water/tex';
import type { AutoColumns } from '@/lib/utils/canvas/terrain/stamps/auto-columns';
import type { LocationGenParams, SettlementNames } from '@/lib/utils/terrain/generate/settlement/params';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TilePatch } from '@/lib/utils/terrain/mask/tiles';
import type { AtlasTone, GenerateRequest, StampLook, TerrainScene, TerrainStyle } from '@/types/maps/terrain';

/** Brings the masks the worker keeps up to date; in a tile update `before` holds the new pixels of the tile. */
export type MaskUpdate = { kind: 'full'; masks: MaskSet } | { kind: 'tiles'; tiles: TilePatch };

export interface ScatterParams {
    size: { w: number; h: number };
    seed: number;
    style: TerrainStyle;
    worldScale: number;
    look: StampLook;
    tone: AtlasTone;
}

interface DrawnMap {
    subject: PictureSubject;
    /** What `elementsAreHalved` found on the page. */
    halve: boolean;
}

export interface TerrainJobs {
    generate: { req: GenerateRequest };
    settlement: { req: GenerateRequest; params: LocationGenParams; names: SettlementNames };
    scatter: { update: MaskUpdate; params: ScatterParams };
    encode: { pixels: Uint8ClampedArray<ArrayBuffer>; w: number; h: number; quality: number };
    /** The water of a settlement. */
    water: { source: WaterSource; painted?: PaintedWater };
    /** A whole map drawn at the size of its scene. */
    preview: DrawnMap;
    /** The files of a map. */
    bake: DrawnMap;
    /** Thumbnails of the palette of a settlement, as data URLs. */
    swatches: { style: TerrainStyle; look: StampLook };
    /** Pictures of the style cards of a settlement. */
    cards: object;
}

/** Blurred biomes under the stamps placed by hand; undefined = as in the last answer, null = the biome is nowhere. */
export interface GroundUpdate {
    w: number;
    h: number;
    fields: (Float32Array | null | undefined)[];
}

/** The automatic stamps of a world and the ground under the ones placed by hand. */
export interface Scatter {
    stamps: AutoColumns;
    ground: GroundUpdate;
}

export interface TerrainJobResults {
    generate: { scene: TerrainScene; masks: MaskSet; scatter: Scatter };
    settlement: { scene: TerrainScene; masks: MaskSet };
    scatter: Scatter;
    encode: Blob;
    water: WaterField | null;
    /** Null where a worker cannot draw. */
    preview: ImageData | null;
    bake: BakedMap | null;
    swatches: Map<SettlementSwatchId, string>;
    cards: Map<string, string>;
}

export type TerrainJobKind = keyof TerrainJobs;

export type TerrainJobOf<K extends TerrainJobKind> = { kind: K } & TerrainJobs[K];

export type TerrainJob = { [K in TerrainJobKind]: TerrainJobOf<K> }[TerrainJobKind];

export interface TerrainMessage<Job = TerrainJob> {
    id: number;
    job: Job;
}

export interface TerrainResult<K extends TerrainJobKind = TerrainJobKind> {
    kind: K;
    value: TerrainJobResults[K];
}

export type TerrainReply = ({ id: number; ok: true } & TerrainResult) | { id: number; ok: false; error: string };
