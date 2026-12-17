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

const PREVIEW_ID = '__preview__';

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

            if (!start) return;

            const { draft, snap } = getSettings();

            const settled = (api.scene.buildings ?? []).filter((b) => b.id !== PREVIEW_ID);

            const hadPreview = settled.length !== (api.scene.buildings ?? []).length;

            const result = resolvePlacement(
                {
                    from: start,
                    to: point,
                    draft,
                    snap,
                    id: phase === 'up' ? crypto.randomUUID() : PREVIEW_ID,
                },
                { ...api.scene, buildings: settled },
                api.maskSet
            );

            if (phase === 'move') {
                if (result.ok) {
                    api.updateScene({ buildings: [...settled, result.building] }, { undoable: false });
                } else if (hadPreview) {
                    api.updateScene({ buildings: settled }, { undoable: false });
                }

                return;
            }

            start = null;

            if (hadPreview) api.updateScene({ buildings: settled }, { undoable: false });

            if (!result.ok) {
                onRejected(result.reason);

                return;
            }

            api.updateScene({ buildings: [...settled, result.building] });
        },
    };
}
