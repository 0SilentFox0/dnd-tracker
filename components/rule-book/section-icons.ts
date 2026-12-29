import {
    BookOpen,
    Dices,
    Gauge,
    HeartPulse,
    type LucideIcon,
    Sparkles,
    Swords,
    Telescope,
} from 'lucide-react';

import type { BookSectionId } from '@/types/rule-book';

export const SECTION_ICONS: Record<BookSectionId, LucideIcon> = {
    lore: Telescope,
    system: BookOpen,
    mechanics: Swords,
    scales: Gauge,
    conditions: HeartPulse,
    magic: Sparkles,
    settings: Dices,
};
