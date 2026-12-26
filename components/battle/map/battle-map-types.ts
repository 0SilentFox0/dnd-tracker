import type { TileRenderState } from './tiles/TileCanvas';

import type { SensorEye } from '@/components/battle/map/fog/MapSensorsLayer';
import type {
    BattleMapLiveView,
    EdgeEditing,
    LookEditing,
    MapDoorsTool,
    ModeTools,
} from '@/lib/hooks/battle';
import type { FogBrush } from '@/lib/hooks/battle';
import type { EditorStamps } from '@/lib/hooks/battle-maps';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapActions,
    BattleMapConfig,
    GridPoint,
    RevealedRun,
} from '@/types/battle/grid';
import type { MapArtScene } from '@/types/maps/battle-map';

export interface BattleMapProps {
    map: BattleMapConfig;
    participants: BattleParticipant[];
    view?: BattleMapLiveView;
    actions?: BattleMapActions;
    look?: BattleMapLook;
    editing?: BattleMapEditing;
    phone?: boolean;
}

export interface BattleMapLook {
    tiles?: TileRenderState;
    className?: string;
    /** read-only previews: no zoom buttons */
    hideCameraControls?: boolean;
}

export interface ArtPreviewState {
    mapId: string;
    scene: MapArtScene;
    revision: number;
    /** Only some cells are painted: the map picture stays under the art canvas. */
    overlay?: boolean;
    lights?: {
        selectedId: string | null;
        select(id: string | null): void;
        move(id: string, at: { x: number; y: number }): void;
    };
    stamps?: { mode: 'stamp' | 'stamp-select'; api: EditorStamps };
}

export interface BattleMapEditing {
    art?: ArtPreviewState | null;
    /** false: no fallback image when the map has no selected background */
    showDefaultBackground?: boolean;
    clickableBlocked?: boolean;
    showBlocked?: boolean;
    strokeTool?: boolean;
    edges?: EdgeEditing | null;
    doors?: MapDoorsTool | null;
    doorLocks?: boolean;
    dmView?: boolean;
    mode?: ModeTools | null;
    look?: LookEditing | null;
    fog?: {
        mode: 'off' | 'reveal' | 'vision';
        revealed: RevealedRun[];
        visible: ReadonlySet<string>;
        explored: ReadonlySet<string>;
        dmEditing: boolean;
        sensors?: readonly SensorEye[];
        active: boolean;
        brush: FogBrush;
        onStroke(cells: GridPoint[]): void;
    };
}
