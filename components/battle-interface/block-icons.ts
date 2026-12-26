import {
    Clock,
    Crown,
    Hourglass,
    ListOrdered,
    type LucideIcon,
    Menu,
    Music,
    Paintbrush,
    ScrollText,
    Swords,
    User,
    Users,
    Video,
    ZoomIn,
} from 'lucide-react';

import type { HudBlockId } from '@/types/battle/interface';

export const BLOCK_ICONS: Record<HudBlockId, LucideIcon> = {
    hero: User,
    dock: Swords,
    initiative: ListOrdered,
    tools: ZoomIn,
    palette: Paintbrush,
    dm: Crown,
    call: Video,
    topbar: Clock,
    menu: Menu,
    timer: Hourglass,
    party: Users,
    log: ScrollText,
    audio: Music,
};
