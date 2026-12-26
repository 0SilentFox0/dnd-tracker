import { HUD_BLOCKS, HUD_PRIORITY } from '@/lib/constants/battle/hud';
import { createHudLayout } from '@/lib/utils/common/hud-layout';

export const battleHud = createHudLayout({
    blocks: HUD_BLOCKS,
    priority: HUD_PRIORITY,
});
