import { HUD_BLOCKS } from '@/lib/constants/battle/hud';
import type { HudViewer } from '@/lib/utils/common/hud-layout';
import type {
    HudBlockId,
    HudBlockKey,
    HudBlocks,
} from '@/types/battle/interface';

// what stays reachable from the menu when switched off
const OFF_PANELS: readonly HudBlockId[] = ['dm', 'log', 'call'];

/** The blocks the menu's panels tile opens; none = the battle draws no tile */
export function listedPanels(
    blocks: HudBlocks,
    viewer: HudViewer,
    folded: readonly HudBlockKey[]
): HudBlockKey[] {
    const off = OFF_PANELS.filter((id) => {
        const { audience } = HUD_BLOCKS[id];

        return blocks[id] === null && (audience === 'all' || audience === viewer);
    });

    return [...folded, ...off];
}
