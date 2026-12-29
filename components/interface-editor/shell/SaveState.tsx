'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Check } from 'lucide-react';

import { useNow } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import { formatRelative } from '@/lib/utils/common/format/relative-time';

const MINUTE_MS = 60_000;

export function SaveState({
    dirty,
    at,
}: {
    dirty: boolean;
    at: number | null;
}) {
    const t = useTranslations('battleInterface.editor');

    const locale = useLocale();

    const now = useNow(MINUTE_MS, !dirty && !!at);

    const ago =
        at && now - at >= MINUTE_MS
            ? formatRelative(new Date(at).toISOString(), locale, now, 'short')
            : null;

    return (
        <span
            aria-live="polite"
            className={cn(
                'flex shrink-0 items-center gap-2 text-sm',
                dirty ? 'text-hud-accent-fg' : 'text-hud-good'
            )}
        >
            {dirty ? (
                <span
                    className="size-2 rounded-full bg-hud-accent"
                    aria-hidden
                />
            ) : (
                <span
                    className="grid size-5 place-items-center rounded-full bg-hud-good"
                    aria-hidden
                >
                    <Check className="size-3.5 stroke-[3] text-[var(--palette-page)]" />
                </span>
            )}
            {dirty ? t('unsaved') : ago ? t('savedAgo', { ago }) : t('saved')}
        </span>
    );
}
