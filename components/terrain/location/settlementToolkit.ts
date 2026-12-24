import type { TerrainEditorApi, TerrainPoint } from '@/lib/hooks/terrain';
import type { SettlementTools } from '@/lib/hooks/terrain-location';
import { paintedShore } from '@/lib/utils/terrain/settlement/edit/painted-shore';
import { settlementScale } from '@/lib/utils/terrain/settlement/scene';
import type { TerrainScene } from '@/types/terrain';

export const PLACE_TOOL_ID = 'settlement-place';

export const ERASE_TOOL_ID = 'settlement-erase';

/** Settings of the tools and what they show: read fresh in every handler. */
export type Toolkit = Pick<SettlementTools, 'ref' | 'set' | 'setGhost' | 'setStatus'>;

/** A point in settlement units. */
export interface Spot {
    x: number;
    y: number;
}

export const settlementOf = (api: TerrainEditorApi) => api.scene.settlement ?? null;

/** The shore of the water painted with materials; null when none is. */
export const shoreOfPaint = (api: TerrainEditorApi) => paintedShore(api.scene, api.maskSet);

export function toSu(scene: TerrainScene, p: TerrainPoint): Spot {
    const k = settlementScale(scene);

    return { x: p.x / k, y: p.y / k };
}
