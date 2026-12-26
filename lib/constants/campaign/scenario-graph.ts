import type { LucideIcon } from 'lucide-react';
import {
    Contact,
    Gem,
    MapPin,
    Skull,
    Sparkles,
    Swords,
    User,
} from 'lucide-react';

import type { MentionType } from '@/types/campaign/scenario';

export const GRAPH_ENTITY_CAP = 150;

export const GRAPH_SMALL_ENTITY_LIMIT = 40;
export const GRAPH_WARN_NODES = 400;
export const GRAPH_TICKS = 300;
export const GRAPH_MIN_TICKS = 90;
export const GRAPH_SCENE_W = 148;
export const GRAPH_SCENE_H = 48;

export const GRAPH_TYPE_STYLE: Record<
    MentionType,
    { icon: LucideIcon; color: string }
> = {
    unit: { icon: Skull, color: 'var(--color-hud-danger)' },
    artifact: { icon: Gem, color: '#e6c25a' },
    character: { icon: User, color: 'var(--color-hud-good)' },
    spell: { icon: Sparkles, color: 'var(--color-chart-4)' },
    battle: { icon: Swords, color: 'var(--color-hud-bad)' },
    marker: { icon: MapPin, color: 'var(--color-chart-2)' },
    acquaintance: { icon: Contact, color: 'var(--color-hud-bone)' },
};
