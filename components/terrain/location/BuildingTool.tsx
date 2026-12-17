import { Home } from 'lucide-react';

import type { TerrainPoint, TerrainToolDef } from '@/lib/hooks/terrain';
import {
    type BuildingDraft,
    resolvePlacement,
} from '@/lib/utils/terrain/buildings/placement';

export interface BuildingToolSettings {
    draft: BuildingDraft;
    snap: boolean;
}

export interface BuildingToolOptions {
    getSettings: () => BuildingToolSettings;
    onRejected: (reason: 'collision') => void;
}

export const BUILDING_TOOL_ID = 'buildings';

export function createBuildingTool({
    getSettings,
    onRejected,
}: BuildingToolOptions): TerrainToolDef {
    let start: TerrainPoint | null = null;

    return {
        id: BUILDING_TOOL_ID,
        icon: Home,
        hotkey: 'H',
        labelKey: 'location.tools.buildings',
        onPointer(phase, point, api) {
            if (phase === 'down') {
                start = point;

                return;
            }

            if (phase !== 'up' || !start) return;

            const { draft, snap } = getSettings();

            const result = resolvePlacement(
                { from: start, to: point, draft, snap, id: crypto.randomUUID() },
                api.scene,
                api.maskSet
            );

            start = null;

            if (!result.ok) {
                onRejected(result.reason);

                return;
            }

            api.updateScene({
                buildings: [...(api.scene.buildings ?? []), result.building],
            });
        },
    };
}
