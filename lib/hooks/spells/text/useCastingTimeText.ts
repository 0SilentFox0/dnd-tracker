'use client';

import { useTranslations } from 'next-intl';

import { useSpellLabels } from '@/lib/hooks/spells/text/useSpellLabels';
import { parseCastingTime } from '@/lib/utils/spells/casting-time';

export function useCastingTimeText() {
    const t = useTranslations('spells.book');

    const labels = useSpellLabels();

    return (text: string) => {
        const time = parseCastingTime(text);

        if (!time) return text;

        return 'cost' in time
            ? labels.cost(time.cost)
            : t(time.unit, { n: time.n });
    };
}
