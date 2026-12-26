import { useWorldEditorContext } from './WorldEditorContext';

import {
    type MarkerTextField,
    useMapFields,
    useMarkerFields,
    useRemoveMap,
} from '@/lib/hooks/world';
import type { WorldMapDetail, WorldMarker } from '@/types/campaign/world';

export function useEditorMapFields(detail: WorldMapDetail) {
    const { campaignId, maps, editor, openMap, tool, setTool } =
        useWorldEditorContext();

    const fields = useMapFields({ campaignId, detail, maps, editor, openMap });

    return { ...fields, openMap, tool, setTool };
}

export function useEditorMarkerFields(
    marker: WorldMarker,
    shows?: readonly MarkerTextField[]
) {
    const { maps, editor, select, openMap, redraw, redrawId } =
        useWorldEditorContext();

    const fields = useMarkerFields({ marker, editor, select, shows });

    const removeMap = useRemoveMap(maps, editor);

    return {
        ...fields,
        removeMap,
        openMap,
        redraw,
        redrawing: redrawId === marker.id,
    };
}
