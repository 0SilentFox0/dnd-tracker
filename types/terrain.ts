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
    material?: MaterialId;
}

export interface TerrainLabel {
    text: string;
    x: number;
    y: number;
    size: number;
    r?: number;
    font?: 'serif' | 'hand';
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

export interface TerrainScene {
    v: 1;
    mode: TerrainMode;
    size: { w: number; h: number };
    style: TerrainStyle;
    seed: number;
    base: MaterialId;
    materials: MaterialId[];
    masks: string[];
    stamps: TerrainStamp[];
    paths: TerrainPath[];
    labels: TerrainLabel[];
    fx: TerrainFx[];
    buildings?: Building[];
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
