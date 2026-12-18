import { Type } from 'lucide-react';

import type { TerrainToolDef, WorldToolsState } from '@/lib/hooks/terrain';
import { addLabel, labelSizeOf } from '@/lib/utils/terrain/labels';

export function createLabelTool(
    requestText: () => Promise<string | null>,
    state?: { readonly current: WorldToolsState }
): TerrainToolDef {
    return {
        id: 'label',
        icon: Type,
        hotkey: 'T',
        labelKey: 'world.tools.label',
        onPointer(phase, point, api) {
            if (phase !== 'down') return;

            void requestText().then((text) => {
                if (!text) return;

                const picked = state?.current;

                const labels = picked
                    ? addLabel(
                          api.scene.labels,
                          text,
                          point.x,
                          point.y,
                          labelSizeOf(picked.labelSize ?? 'M', api.scene.size),
                          picked.labelKind ?? 'region'
                      )
                    : addLabel(api.scene.labels, text, point.x, point.y);

                if (labels.length !== api.scene.labels.length) api.updateScene({ labels });
            });
        },
    };
}
