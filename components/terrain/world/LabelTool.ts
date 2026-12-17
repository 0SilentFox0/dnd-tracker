import { Type } from 'lucide-react';

import type { TerrainToolDef } from '@/lib/hooks/terrain';
import { addLabel } from '@/lib/utils/terrain/labels';

export function createLabelTool(
    requestText: () => Promise<string | null>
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

                const labels = addLabel(api.scene.labels, text, point.x, point.y);

                if (labels.length !== api.scene.labels.length) api.updateScene({ labels });
            });
        },
    };
}
