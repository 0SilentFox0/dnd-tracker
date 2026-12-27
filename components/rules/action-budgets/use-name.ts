'use client';

import { useTranslations } from 'next-intl';

import type { ActionBudgetsState } from '@/lib/hooks/mechanics';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { ActionUse } from '@/lib/utils/battle/economy/types';

/** The base names these by battle texts, which this page does not load */
const OWN = [
    'attack',
    'secondAttack',
    'move',
    'spell',
    'ability',
    'item',
    'gear',
    'control',
] as const;

export function useUseName(uses: ActionBudgetsState['uses']) {
    const t = useTranslations('actionBudgets.uses');

    const tx = useTranslator();

    return (use: ActionUse): string => {
        const own = OWN.find((key) => key === use);

        if (own) return t(own);

        const known = uses.find((u) => u.use === use);

        return known ? tx(known.label) : use;
    };
}
