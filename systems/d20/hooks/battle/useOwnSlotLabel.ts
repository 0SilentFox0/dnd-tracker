'use client';

import { useTranslations } from 'next-intl';

export function useOwnSlotLabel() {
    const t = useTranslations('battle.hero.slots');

    return (slot: { level: number; current: number; max: number }) =>
        t('pactLabel', {
            level: slot.level,
            current: slot.current,
            max: slot.max,
        });
}
