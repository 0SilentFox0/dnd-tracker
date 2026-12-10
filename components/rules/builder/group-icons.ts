import {
    Cog,
    Crown,
    Dices,
    HeartPulse,
    type LucideIcon,
    Mountain,
    Swords,
    WandSparkles,
} from 'lucide-react';

import type { RulesGroup } from '@/lib/utils/rules/groups';

export const GROUP_ICONS: Record<RulesGroup, LucideIcon> = {
    combat: Swords,
    survival: HeartPulse,
    checks: Dices,
    magic: WandSparkles,
    heroes: Crown,
    world: Mountain,
    advanced: Cog,
};
