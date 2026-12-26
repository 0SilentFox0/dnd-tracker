import { withCorruption, withCorruptionStat } from './withCorruption';

import type { SystemUi } from '@/components/systems/types';
import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';

export const WFRPCORRUPTION_MODULE_UI = defineAddon<SystemUi>((prev) => ({
    StatsTab: withCorruption(prev.StatsTab),
    HeroStats: withCorruptionStat(prev.HeroStats),
}));
