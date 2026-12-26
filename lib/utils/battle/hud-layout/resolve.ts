import { battleHud } from './instance';

import type { ResolvedHudOf } from '@/lib/utils/common/hud-layout';
import type { HudBlockId } from '@/types/battle/interface';

export type ResolvedHud = ResolvedHudOf<HudBlockId>;

export const { resolveHud } = battleHud;
