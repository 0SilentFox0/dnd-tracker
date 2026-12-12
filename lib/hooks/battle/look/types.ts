import type { LOOK_LIGHT_PRESETS } from '@/lib/constants/battle';
import type { GridPoint, MapLight, MapLook } from '@/types/battle-grid';

export type LookLightPresetId = keyof typeof LOOK_LIGHT_PRESETS;

export type LookLightParams = Omit<MapLight, 'x' | 'y'>;

export type LookBrush = 'cell' | 'zone' | 'all';

export interface LookController {
    look: MapLook | undefined;
    lights: readonly MapLight[];
    pending: boolean;
    setLook(next: MapLook | null, onSettled?: () => void): void;
    setLights(next: MapLight[], onSettled?: () => void): void;
}

export interface LookToolStateValue {
    tool: string;
    paint: { brush: LookBrush; floor: number };
    zoneFrom: GridPoint | null;
    pendingLight: LookLightParams | null;
}

export interface LookToolState {
    state: LookToolStateValue;
    open(
        next: Partial<LookToolStateValue> & { tool: 'paint' | 'light' | 'none' }
    ): void;
    patch(next: { zoneFrom: GridPoint | null }): void;
}

export interface LookStroke {
    commit(cells: GridPoint[]): void;
    pending: ReadonlyMap<string, GridPoint>;
}

export interface LookTools {
    current: MapLook;
    lights: readonly MapLight[];
    brush: LookBrush;
    floor: number;
    stroke: LookStroke;
    zoneFrom: GridPoint | null;
    setBrush(brush: LookBrush): void;
    pickFloor(code: number): void;
    pickWall(id: string): void;
    reset(): void;
    clickZone(p: GridPoint): void;
    clickLight(p: GridPoint): void;
    light: {
        params: LookLightParams;
        preset: LookLightPresetId | null;
        selectPreset(id: LookLightPresetId): void;
        set(patch: Partial<Pick<LookLightParams, 'radius' | 'color'>>): void;
    };
}

export type LookToolKind = 'none' | 'paint' | 'light';

export interface ToolSlot {
    panLocked: boolean;
    toolActive: boolean;
    paletteOpen: boolean;
    clickCell(p: GridPoint): void;
    closeTool(): void;
    raw: unknown;
}

export interface LookEditing {
    lights: readonly MapLight[];
    picked: GridPoint | null;
    pending: ReadonlyMap<string, GridPoint>;
    stroke: ((cells: GridPoint[]) => void) | null;
}

export interface MapLookTool {
    look: LookTools;
    tool: LookToolKind;
    setTool(t: LookToolKind): void;
    active: boolean;
    editing: LookEditing | null;
    slot: ToolSlot;
}
