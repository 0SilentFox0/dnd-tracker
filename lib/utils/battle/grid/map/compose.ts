import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import type { MapScene } from '@/lib/utils/battle/interaction';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleMapView } from '@/types/battle/grid';

interface ComposeMapViewInput {
    scene: MapScene;
    rules: Ruleset;
    overlay: Pick<
        BattleMapView,
        'returnId' | 'impactFor' | 'effects' | 'round' | 'mode'
    > & { pendingStroke: ReadonlySet<string> };
}

/** The static part of the view; what the pointer adds comes from `createMapHoverSource`. */
export function composeMapView({
    scene,
    rules,
    overlay: { returnId, pendingStroke, ...rest },
}: ComposeMapViewInput): BattleMapView {
    return {
        ...scene.view,
        cellFeet: cellFeetOf(rules),
        ...(returnId && { returnId }),
        ...(pendingStroke.size > 0 && { pendingStroke }),
        ...rest,
    };
}
