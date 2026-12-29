import { battleHud } from './instance';

import { sharesScreen as sharesScreenIn } from '@/lib/utils/common/hud-layout';
import type { HudBlockId } from '@/types/battle/interface';

export { type ZoneState, zoneStates } from './draft';
export { dockForm, heroForm } from './fit';
export { battleHud } from './instance';
export { listedPanels } from './listed-panels';
export { type ResolvedHud, resolveHud } from './resolve';
export {
    HUD_PADDING_PX,
    type LayoutIssue,
    type Rect,
    zoneRect,
} from '@/lib/utils/common/hud-layout';
export { orderTiles } from '@/lib/utils/common/hud-layout/screen-draft';
export type { HudViewer } from '@/types/battle/interface';

export const { overlapsOf, planMove, resizeBlock, toggleBlock, layoutIssues } =
    battleHud;

export const sharesScreen = (a: HudBlockId, b: HudBlockId) =>
    sharesScreenIn(battleHud.registry, a, b);
