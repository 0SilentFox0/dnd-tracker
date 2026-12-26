import type { MapLookTool } from '@/lib/hooks/battle/look';
import type { MapBackgroundTool } from '@/lib/hooks/battle/map-tools/dm-tools/useMapBackgroundTool';
import type { MapDoorsTool } from '@/lib/hooks/battle/map-tools/dm-tools/useMapDoors';
import type { MapLightTool } from '@/lib/hooks/battle/map-tools/dm-tools/useMapLightTool';
import type { MapMotionTool } from '@/lib/hooks/battle/map-tools/dm-tools/useMapMotionTool';
import type { MapMoveColorTool } from '@/lib/hooks/battle/map-tools/dm-tools/useMapMoveColorTool';
import type { MapUpdateTool } from '@/lib/hooks/battle/map-tools/dm-tools/useMapUpdateTool';
import type { MapWeatherTool } from '@/lib/hooks/battle/map-tools/dm-tools/useMapWeatherTool';
import type { useMapFogTool } from '@/lib/hooks/battle/map-tools/fog/useMapFogTool';
import type { MapTerrainTool } from '@/lib/hooks/battle/map-tools/terrain/useMapTerrainTool';
import type { ModeTools } from '@/lib/hooks/battle/modes/tools';
import type { MapHoverSource } from '@/lib/hooks/battle/scene/map/hover';
import type { TileLayerChunks } from '@/lib/utils/battle/tiles/derive';
import type { Viewer } from '@/lib/utils/battle/view/redaction/visibility';
import type { BattleScene } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapActions,
    BattleMapConfig,
    BattleMapView,
} from '@/types/battle/grid';

export interface BattleMapScene {
    battle: BattleScene;
    viewer: Viewer;
    tileChunks?: TileLayerChunks;
    tileVersion?: number;
    map: BattleMapConfig;
    participants: BattleParticipant[];
    view: BattleMapView & { hover: MapHoverSource };
    followTurn: { on: boolean; toggle(): void } | null;
    actions: BattleMapActions;
    placement: { active: boolean; toggle(): void } | null;
    /** Turns off every DM map tool (placement, terrain, fog, palettes, mode tool). */
    closeTools(): void;
    terrainTool: MapTerrainTool | null;
    fogTool: ReturnType<typeof useMapFogTool>;
    modeTools: ModeTools | null;
    lookTool: MapLookTool | null;
    weatherTool: MapWeatherTool | null;
    lightTool: MapLightTool | null;
    motionTool: MapMotionTool | null;
    moveColorTool: MapMoveColorTool | null;
    backgroundTool: MapBackgroundTool | null;
    mapUpdate: MapUpdateTool | null;
    doors: MapDoorsTool;
    edgesLinked: boolean;
}
