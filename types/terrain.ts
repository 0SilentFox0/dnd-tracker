import type { WorldParams } from '@/lib/utils/terrain/generate/world/params';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { MapArtScene } from '@/types/battle-map';

export type TerrainMode = 'world' | 'location' | 'battle';

export type TerrainStyle = 'color' | 'ink';

export type MaterialId = string;

export type StampType = string;

export interface TerrainStamp {
    t: StampType;
    v: number;
    x: number;
    y: number;
    s: number;
    r: number;
    f?: true;
    hue?: number;
}

export interface TerrainPath {
    kind: 'river' | 'road' | 'wall';
    pts: [number, number][];
    w: number;
    /** Rivers: full width per vertex (scene units), growing downstream; absent = tapered from `w`. */
    ws?: number[];
    material?: MaterialId;
    /** World roads: a textured track or a dashed trail (default tract). */
    style?: 'tract' | 'trail';
}

export interface TerrainLabel {
    text: string;
    x: number;
    y: number;
    size: number;
    r?: number;
    font?: 'serif' | 'hand';
    /** World maps: engraved caption class (default region). */
    kind?: 'region' | 'area' | 'sea';
    /** Extra letter spacing in em. */
    spacing?: number;
}

export interface TerrainFx {
    kind: 'blizzard' | 'hell' | 'fog';
    mask: number;
    channel: number;
}

export interface Building {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
    r: number;
    shape: 'rect' | 'L' | 'round';
    roof: MaterialId;
    floors?: 1 | 2 | 3;
    kind?: 'house' | 'hall' | 'tower' | 'temple' | 'dock' | 'wall-tower';
}

export interface TerrainBattle {
    cols: number;
    rows: number;
    walls: MapArtScene['walls'];
    openings: MapArtScene['openings'];
    lights: MapArtScene['lights'];
    ambient: MapArtScene['ambient'];
    cellOverrides: Record<string, MaterialId | 'none'>;
}

/** Auto forests and mountains of a world: catalog images or procedural sprites. */
export type StampLook = 'painted' | 'schematic';

export interface TerrainScene {
    v: 1;
    mode: TerrainMode;
    size: { w: number; h: number };
    style: TerrainStyle;
    seed: number;
    /** World mode only; absent = 1 (region). */
    worldScale?: 1 | 2 | 3 | 4;
    /** World mode only; absent = painted. */
    stampLook?: StampLook;
    base: MaterialId;
    materials: MaterialId[];
    masks: string[];
    stamps: TerrainStamp[];
    paths: TerrainPath[];
    labels: TerrainLabel[];
    fx: TerrainFx[];
    buildings?: Building[];
    settlement?: Settlement;
    battle?: TerrainBattle;
}

export interface TerrainArtRecord {
    scene: TerrainScene | null;
    sceneVersion: number;
    bakedUrl: string | null;
    bakedSceneVersion: number | null;
    animUrl: string | null;
}

export type TerrainOwnerRef = {
    kind: 'world' | 'battle';
    campaignId: string;
    mapId: string;
};

export interface GenerateRequest {
    seed: number;
    size: { w: number; h: number };
    style: TerrainStyle;
    params?: WorldParams;
    extra?: Record<string, unknown>;
}

type Generated = { scene: TerrainScene; masks: MaskSet };

export type TerrainGenerator = (req: GenerateRequest) => Generated | Promise<Generated>;

export type Pt = [number, number];

export type RoofKind = 'terracotta' | 'slate' | 'shingle' | 'thatch' | 'lead' | 'moss' | 'stone';

export type SettlementKind = 'hamlet' | 'village' | 'town' | 'city' | 'capital';

interface Tag {
    id: number;
    g?: number;
    u?: 1;
}

export interface SWing {
    c: number;
    ww: number;
    wl: number;
    sd: 1 | -1;
    hip: boolean;
}

export interface SPart {
    x: number;
    y: number;
    w: number;
    h: number;
    a: number;
    hip?: boolean;
    pyr?: boolean;
    cut?: boolean;
    rk?: RoofKind;
    ht?: number;
}

export interface SBuilding extends Tag {
    x: number;
    y: number;
    w: number;
    h: number;
    a: number;
    kind: 'house' | 'barn' | 'shed' | 'church' | 'cathedral' | 'dome' | 'keep' | 'hall';
    rk: RoofKind;
    tone: number;
    tint: string;
    ox: number;
    oy: number;
    ps: number;
    hip: boolean;
    pyr?: boolean;
    ht: number;
    chim: boolean;
    chimS: [1 | -1, 1 | -1];
    chim2?: true;
    chimBig?: true;
    dorm: 0 | 1;
    wear: boolean;
    wings: SWing[];
    parts?: SPart[];
    pre?: { t: 'butt'; x: number; y: number; a: number; w: number; h: number }[];
    post?: (
        | { t: 'apse'; x: number; y: number; a: number; r: number; rk: RoofKind }
        | { t: 'cone'; x: number; y: number; r: number; rk: RoofKind }
    )[];
    pillars?: true;
    awning?: { col: string; f: 1 | -1 };
    r?: number;
}

export interface SRoad extends Tag {
    pts: Pt[];
    w: number;
    kind: 'dirt' | 'street';
    outside?: true;
}

export interface SPathLine extends Tag {
    pts: Pt[];
    w: number;
    apron?: true;
}

export interface SYard extends Tag {
    x: number;
    y: number;
    w: number;
    h: number;
    a: number;
    churchyard?: true;
    dirt?: true;
    fill?: string;
}

export interface SLot extends Tag {
    poly: Pt[];
    kind: 'ward' | 'lot' | 'park' | 'yard' | 'bailey';
    tone?: number;
}

export interface SField extends Tag {
    poly: Pt[];
    a: number;
    kind: 'plough' | 'wheat' | 'green' | 'flax' | 'orchard';
    hay: boolean;
}

export interface STree extends Tag {
    x: number;
    y: number;
    r: number;
    sp: 'oak' | 'birch' | 'poplar' | 'pine' | 'willow' | 'bush' | 'fruit';
    j: number;
}

export interface SBridge extends Tag {
    x: number;
    y: number;
    a: number;
    w: number;
    l: number;
}

export interface STower extends Tag {
    x: number;
    y: number;
    r: number;
    roof?: 'slate' | 'terra';
    cone?: boolean;
    castle?: true;
    free?: true;
}

export interface SGate extends Tag {
    x: number;
    y: number;
    a: number;
    path?: Pt[];
    ext?: Pt[];
}

export interface SDecor extends Tag {
    t: 'well' | 'hay' | 'wheel' | 'windmill' | 'grave' | 'sign' | 'barrel' | 'forge';
    x: number;
    y: number;
    a?: number;
    s?: number;
}

export interface SDock extends Tag {
    a: Pt;
    b: Pt;
    w: number;
}

export interface SBoat extends Tag {
    x: number;
    y: number;
    a: number;
    len: number;
    sail?: boolean;
    hue?: number;
    ship?: true;
}

export interface SStall extends Tag {
    x: number;
    y: number;
    w: number;
    h: number;
    a: number;
    col: string;
}

export interface SettlementCoast {
    side: 0 | 1 | 2 | 3;
    base: number;
    amp: number;
    off: number;
    len: number;
    pts: Pt[];
}

export interface SGreen {
    id: number;
    x: number;
    y: number;
    r: number;
}

export interface SPoly extends Tag {
    poly: Pt[];
}

export interface SWall extends Tag {
    run: Pt[];
}

export interface Settlement {
    w: number;
    h: number;
    seedKey: string;
    kind: SettlementKind;
    opts: { wall: boolean; river: boolean; coast: boolean };
    biome: 'savanna-grass-1' | 'jungle-floor-2';
    name: string;
    subtitle: string;
    nextId: number;
    roads: SRoad[];
    paths: SPathLine[];
    houses: SBuilding[];
    yards: SYard[];
    lots: SLot[];
    fields: SField[];
    trees: STree[];
    ponds: Pt[][];
    bridges: SBridge[];
    towers: STower[];
    gates: SGate[];
    decor: SDecor[];
    docks: SDock[];
    boats: SBoat[];
    plazas: Pt[][];
    greens: SGreen[];
    stalls: SStall[];
    river: { pts: Pt[]; w: number } | null;
    coast: SettlementCoast | null;
    wallPoly: Pt[] | null;
    cityPoly: Pt[] | null;
    gateIdx: number[];
    castle: { poly: Pt[]; c: Pt } | null;
    hallId: number | null;
    center: Pt;
    rw: number;
    uyards: SYard[];
    uplazas: SPoly[];
    ubaileys: SPoly[];
    uwalls: SWall[];
    ugates: SGate[];
    utowers: STower[];
}
