'use client';

import { useTranslations } from 'next-intl';
import { Waves } from 'lucide-react';

export function AnimatedBadge() {
    const t = useTranslations('maps.editor.art');

    return (
        <span
            role="img"
            aria-label={t('animated')}
            className="absolute right-0.5 top-0.5 rounded-sm bg-black/60 p-0.5 text-hud-accent-fg"
        >
            <Waves className="size-3" aria-hidden />
        </span>
    );
}
