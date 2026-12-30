import {
    Filter,
    List,
    MapPin,
    PanelRight,
    PencilRuler,
    Route,
    Video,
    View,
    ZoomIn,
} from 'lucide-react';

import type { LayoutScreen } from '@/lib/hooks/battle-interface';
import { WORLD_PRESETS, worldHud } from '@/lib/utils/world/hud-layout';
import type { WorldBlockId } from '@/types/campaign/world-interface';

export const WORLD_SCREEN: LayoutScreen<WorldBlockId> = {
    key: 'world',
    read: (layout) => layout.world,
    write: (layout) => ({ screen: 'world', layout }),
    hud: worldHud,
    presets: WORLD_PRESETS,
    icons: {
        view: View,
        tools: PencilRuler,
        crumbs: Route,
        places: MapPin,
        work: PanelRight,
        zoom: ZoomIn,
        call: Video,
        filters: Filter,
        legend: List,
    },
    // the collapsed campaign rail and the header
    frame: { w: 72, h: 49 },
    backdrop: '/bg/vey-strait-2k.webp',
};
