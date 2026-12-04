'use client';

import { useTranslations } from 'next-intl';

import { HudPill } from '@/components/hud/page';

export interface RestPillSpec {
    id: 'dead' | 'shortRest' | 'exhaustion' | 'inspiration' | 'fortune' | 'fate';
    tone: 'npc' | 'accent';
    values?: Record<string, number>;
}

export function RestPills({ items }: { items: RestPillSpec[] }) {
    const t = useTranslations('rest.badges');

    return (
        <>
            {items.map(({ id, tone, values }) => (
                <HudPill key={id} tone={tone}>
                    {t(id, values)}
                </HudPill>
            ))}
        </>
    );
}
