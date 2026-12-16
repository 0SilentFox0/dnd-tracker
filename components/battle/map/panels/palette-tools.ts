import {
    BrickWall,
    CloudFog,
    CloudRain,
    Eraser,
    Flame,
    Footprints,
    Hammer,
    Image as ImageIcon,
    Lightbulb,
    type LucideIcon,
    Move,
    PaintBucket,
    Palette,
    RefreshCw,
    Scissors,
    Shield,
    SquareX,
    Sun,
    Wrench,
} from 'lucide-react';

import { PlaceGroupIcon } from '@/components/hud/icons/battle/palette';
import type { BattleMapScene } from '@/lib/hooks/battle';
import type { TerrainBrush } from '@/lib/hooks/battle';
import type { DmToolId } from '@/lib/utils/battle/dm-tools';

export interface BrushTool {
    id: DmToolId;
    icon: LucideIcon;
    brush: TerrainBrush;
}

const brush = (id: DmToolId, icon: LucideIcon, kind: TerrainBrush) => ({
    id,
    icon,
    brush: kind,
});

export const PLACE_ICON = PlaceGroupIcon;

export const TERRAIN_TOOLS: BrushTool[] = [
    brush('wall', BrickWall, 'wall'),
    brush('difficult', Footprints, 'difficult'),
    brush('hazard', Flame, 'hazard'),
    brush('erase', Eraser, 'erase'),
];

export const ZONE_TOOLS: BrushTool[] = [
    brush('barrier', Shield, 'barrier'),
    brush('eraseZone', SquareX, 'erase-zone'),
];

export const EDGE_TOOLS: BrushTool[] = [
    brush('edgeWall', BrickWall, 'edge-wall'),
    brush('edgeBars', Shield, 'edge-bars'),
    brush('edgeErase', Scissors, 'edge-erase'),
    brush('edgeBreak', Hammer, 'edge-break'),
    brush('edgeRestore', Wrench, 'edge-restore'),
];

export const STATE_EDGE_IDS: DmToolId[] = ['edgeBreak', 'edgeRestore'];

export const FOG_ICON = CloudFog;

export const BACKGROUND_ICON = ImageIcon;

export const MOTION_ICON = Move;

export const MOVE_COLOR_ICON = PaintBucket;

export const UPDATE_ICON = RefreshCw;

export const WEATHER_ICON = CloudRain;

export const LIGHT_ICON = Sun;

export const LOOK_PAINT_ICON = Palette;

export const LOOK_LAMPS_ICON = Lightbulb;

const BY_BRUSH = new Map(
    [...TERRAIN_TOOLS, ...ZONE_TOOLS, ...EDGE_TOOLS].map((tool) => [
        tool.brush,
        tool.id,
    ])
);

export type LookItemId = 'lookPaint' | 'lookLamps';

export type PaletteItemId = DmToolId | LookItemId;

export const LOOK_NAME_KEYS = {
    lookPaint: 'editor.art.floorMaterial',
    lookLamps: 'editor.art.lights',
} as const satisfies Record<LookItemId, string>;

export const isLookItem = (id: PaletteItemId): id is LookItemId =>
    id in LOOK_NAME_KEYS;

export function activeItemOf(scene: BattleMapScene): PaletteItemId | null {
    if (scene.placement?.active) return 'place';

    if (scene.terrainTool?.active)
        return BY_BRUSH.get(scene.terrainTool.brush.kind) ?? null;

    if (scene.fogTool?.active) return 'fog';

    if (scene.backgroundTool?.active) return 'background';

    if (scene.motionTool?.active) return 'motion';

    if (scene.moveColorTool?.active) return 'moveColor';

    if (scene.weatherTool?.active) return 'weather';

    if (scene.lightTool?.active) return 'light';

    if (scene.lookTool?.active)
        return scene.lookTool.tool === 'paint' ? 'lookPaint' : 'lookLamps';

    if (scene.modeTools?.paletteOpen || scene.modeTools?.toolActive)
        return 'modeTools';

    return null;
}
