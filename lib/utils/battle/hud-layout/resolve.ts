import { battleHud } from './instance';

import type { ResolvedHudOf } from '@/lib/utils/common/hud-layout';
import type { HudBlockKey } from '@/types/battle/interface';

export type ResolvedHud = ResolvedHudOf<HudBlockKey>;

export const { resolveHud } = battleHud;
