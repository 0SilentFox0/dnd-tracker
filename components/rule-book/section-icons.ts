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

/** The silk of each section's bookmark */
export const SECTION_SILK: Record<BookSectionId, string> = {
    lore: '#1f7a6d',
    system: '#8a2430',
    mechanics: '#ae5522',
    scales: '#2a639c',
    conditions: '#56793f',
    magic: '#75429b',
    settings: '#94701a',
};
