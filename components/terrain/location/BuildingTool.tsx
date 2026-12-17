import { Home } from 'lucide-react';

import type { TerrainPoint, TerrainToolDef } from '@/lib/hooks/terrain';
import type { BuildingSelection } from '@/lib/hooks/terrain-location';
import {
    type BuildingDraft,
    findBuildingAt,
    resolveMove,
    resolvePlacement,
} from '@/lib/utils/terrain/buildings/placement';
import type { Building } from '@/types/terrain';

export interface BuildingToolSettings {
    draft: BuildingDraft;
    snap: boolean;
}

export interface BuildingToolOptions {
    getSettings: () => BuildingToolSettings;
    onRejected: (reason: 'collision') => void;
    selection: BuildingSelection;
}

interface Drag {
    original: Building;
    grab: TerrainPoint;
    current: Building;
}

export const BUILDING_TOOL_ID = 'buildings';

const PREVIEW_ID = '__preview__';

export function createBuildingTool({
    getSettings,
    onRejected,
    selection,
}: BuildingToolOptions): TerrainToolDef {
    let start: TerrainPoint | null = null;

    let drag: Drag | null = null;

    const replace = (list: readonly Building[], b: Building) => list.map((x) => (x.id === b.id ? b : x));

    return {
        id: BUILDING_TOOL_ID,
        icon: Home,
        hotkey: 'H',
        labelKey: 'location.tools.buildings',
        onPointer(phase, point, api) {
            if (phase === 'down') {
                const hit = findBuildingAt(api.scene.buildings ?? [], point.x, point.y);

                selection.set(hit?.id ?? null);

                if (hit) {
                    drag = { original: hit, grab: { x: point.x - hit.x, y: point.y - hit.y }, current: hit };
                    start = null;
                } else {
                    start = point;
                }

                return;
            }

            if (drag) {
                const d = drag;

                const { snap } = getSettings();

                const buildings = api.scene.buildings ?? [];

                if (phase === 'move') {
                    const next = resolveMove(
                        d.original,
                        { x: point.x - d.grab.x, y: point.y - d.grab.y },
                        snap,
                        { ...api.scene, buildings: buildings.filter((b) => b.id !== d.original.id) },
                        api.maskSet
                    );

                    if (next && (next.x !== d.current.x || next.y !== d.current.y)) {
                        d.current = next;
                        api.updateScene({ buildings: replace(buildings, next) }, { undoable: false });
                    }

                    return;
                }

                drag = null;

                if (d.current === d.original) return;

                api.updateScene({ buildings: replace(buildings, d.original) }, { undoable: false });
                api.updateScene({ buildings: replace(buildings, d.current) });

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
