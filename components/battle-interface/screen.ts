import { BLOCK_ICONS } from './block-icons';

import { HUD_PRESETS, ORDERABLE_ACTIONS } from '@/lib/constants/battle/hud';
import type { LayoutScreen } from '@/lib/hooks/battle-interface';
import { battleHud } from '@/lib/utils/battle/hud-layout';
import type { HudBlockId } from '@/types/battle/interface';

export const BATTLE_SCREEN: LayoutScreen<HudBlockId> = {
    key: 'battle',
    read: (layout) => layout.battle,
    write: (layout) => ({ screen: 'battle', layout }),
    hud: battleHud,
    presets: HUD_PRESETS,
    icons: BLOCK_ICONS,
    frame: { w: 0, h: 0 },
    backdrop: '/battle-maps/nicolas-tomb.webp',
    actions: ORDERABLE_ACTIONS,
};
