import type { LucideIcon } from 'lucide-react';
import {
    BookText,
    Gem,
    LayoutDashboard,
    Map as MapIcon,
    Sparkles,
    Swords,
    User,
} from 'lucide-react';

import {
    DM_DASHBOARD_SECTIONS,
    PLAYER_DASHBOARD_SECTIONS,
} from '@/lib/constants/campaign-dashboard';

export const RAIL_ICONS: Record<string, LucideIcon> = {
    ...Object.fromEntries(
        [...DM_DASHBOARD_SECTIONS, ...PLAYER_DASHBOARD_SECTIONS].map((s) => [
            s.key,
            s.icon,
        ])
    ),
    overview: LayoutDashboard,
    journal: BookText,
    world: MapIcon,
    battle: Swords,
    character: User,
    itemsMagic: Sparkles,
    artifacts: Gem,
};
