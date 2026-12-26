import { Type } from 'lucide-react';

import type { TerrainToolDef, WorldToolsState } from '@/lib/hooks/terrain';
import { addLabel, labelSizeOf } from '@/lib/utils/terrain/labels';

export function createLabelTool(state: { readonly current: WorldToolsState }): TerrainToolDef {
    return {
        id: 'label',
        icon: Type,
        hotkey: 'T',
        group: 'text',
        labelKey: 'world.tools.label',
        hintKey: 'world.hints.label',
        onPointer(phase, point, api) {
            if (phase !== 'down') return;

            const { labelText = '', labelSize = 'M', labelKind = 'region' } = state.current;

            const labels = addLabel(
                api.scene.labels,
                labelText,
                point.x,
                point.y,
                labelSizeOf(labelSize, api.scene.size),
                labelKind
            );

            if (labels.length !== api.scene.labels.length) api.updateScene({ labels });
        },
    };
}
