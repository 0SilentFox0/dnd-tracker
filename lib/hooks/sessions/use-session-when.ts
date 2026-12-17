'use client';

import { useLocale, useTranslations } from 'next-intl';

import { sessionMinutes, splitDuration } from '@/lib/utils/sessions/duration';

export function useSessionWhen(
    startedAt: string,
    endedAt: string | null,
    dateOn: 'start' | 'end' = 'start'
): { date: string; duration: string | null } {
    const t = useTranslations('session.card');

    const locale = useLocale();

    const dateIso = dateOn === 'end' && endedAt ? endedAt : startedAt;

    const date = new Intl.DateTimeFormat(locale, {
        dateStyle: 'medium',
        timeZone: 'UTC',
    }).format(new Date(dateIso));

    if (!endedAt) return { date, duration: null };

    const { hours, minutes } = splitDuration(sessionMinutes(startedAt, endedAt));

    return {
        date,
        duration: hours
            ? t('duration', { hours, minutes })
            : t('durationMinutes', { minutes }),
    };
}
