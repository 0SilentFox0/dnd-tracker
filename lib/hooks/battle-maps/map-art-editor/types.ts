import type { MapDims } from '@/lib/utils/battle/map-art';
import type { BattleMapConfig } from '@/types/battle-grid';
import type {
    MapArtScene,
    MapArtStamp,
    OpeningKind,
} from '@/types/battle-map';
import type { LogLine } from '@/types/text';

export type ArtTool =
    | 'floor'
    | 'floor-fill'
    | 'floor-erase'
    | 'wall'
    | 'wall-erase'
    | 'room'
    | 'opening'
    | 'blocked'
    | 'light'
    | 'stamp'
    | 'stamp-select';

export type Point = { x: number; y: number };

export type MapInput = MapDims &
    Pick<BattleMapConfig, 'walls' | 'bars' | 'doors' | 'blocked'>;

export interface EditorStamps {
    asset: string | null;
    setAsset(id: string | null): void;
    snap: boolean;
    setSnap(v: boolean): void;
    showAllBlocking: boolean;
    setShowAllBlocking(v: boolean): void;
    ghost: { rot: number; flip: boolean };
    rotateGhost(dir: 1 | -1): void;
    flipGhost(): void;
    selectedId: string | null;
    select(id: string | null): void;
    place(at: Point): void;
    update(
        id: string,
        patch: Partial<Omit<MapArtStamp, 'id'>>,
        coalesceKey?: string
    ): void;
    remove(id: string): void;
    duplicate(id: string): void;
    reorder(id: string, dir: 1 | -1): void;
}

export interface OpeningMaterial {
    kind: OpeningKind;
    material: string;
    locked: boolean;
}

export interface Materials {
    floor: number;
    wall: string;
    blocked: string | null;
    opening: OpeningMaterial;
}

export type MaterialsPatch = Partial<Omit<Materials, 'opening'>> & {
    opening?: Partial<OpeningMaterial>;
};

export interface EditorCore {
    commit(next: MapArtScene, coalesceKey?: string | null): void;
    rawRef: { readonly current: MapArtScene | null };
    mapRef: { readonly current: MapInput };
    setNotice(notice: LogLine): void;
}
