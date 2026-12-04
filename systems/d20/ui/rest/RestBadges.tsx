'use client';

import {
    RestPills,
    type RestPillSpec,
} from '@/components/character-profile/rest/RestPills';
import type { RestBadgesProps } from '@/components/systems/types';

export function RestBadges({ sheet }: RestBadgesProps) {
    const { rest } = sheet;

    if (!rest) return null;

    const items: RestPillSpec[] = [];

    if (rest.exhaustion > 0)
        items.push({
            id: 'exhaustion',
            tone: 'npc',
            values: { level: rest.exhaustion },
        });

    if (rest.inspiration) items.push({ id: 'inspiration', tone: 'accent' });

    return <RestPills items={items} />;
}
