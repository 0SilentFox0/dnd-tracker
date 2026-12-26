'use client';

import { useCallback, useMemo, useState } from 'react';

import { useLayerVisibility } from '@/lib/hooks/world/layers/useLayerVisibility';
import type { useWorldEditor } from '@/lib/hooks/world/useWorldEditor';
import type {
    LayerRect,
    WorldLayer,
    WorldMarker,
} from '@/types/campaign/world';

export function useWorldLayerState(
    items: WorldLayer[],
    markers: WorldMarker[],
    editor: ReturnType<typeof useWorldEditor>
) {
    const layerIds = useMemo(() => items.map((l) => l.id), [items]);

    const visibility = useLayerVisibility(layerIds);

    const [wantedLayerId, setActiveLayer] = useState<string | null>(null);

    const [wantedImageEditId, setImageEdit] = useState<string | null>(null);

    // a deleted layer or one of another map silently stops being active
    const activeLayerId =
        wantedLayerId && layerIds.includes(wantedLayerId)
            ? wantedLayerId
            : null;

    const imageEditId =
        wantedImageEditId && layerIds.includes(wantedImageEditId)
            ? wantedImageEditId
            : null;

    const onRectChange = useCallback(
        (id: string, rect: LayerRect) =>
            void editor.layers.update.mutateOk({ id, data: { rect } }),
        [editor.layers.update]
    );

    return {
        items,
        visibility,
        showUnlayered: markers.some((m) => !m.layerId),
        active: { id: activeLayerId, set: setActiveLayer },
        imageEdit: { layerId: imageEditId, set: setImageEdit },
        onRectChange,
    };
}
