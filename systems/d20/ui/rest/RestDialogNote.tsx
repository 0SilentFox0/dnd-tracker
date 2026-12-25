'use client';

import { useTranslations } from 'next-intl';

import { useCampaignRules } from '@/lib/hooks/systems-kit';

export function RestDialogNote({ campaignId }: { campaignId: string }) {
    const t = useTranslations('rest.restDialog');

    const { data: rules } = useCampaignRules(campaignId);

    return rules
        ? t('description', { hitDice: rules.outOfCombat.longRestHitDice })
        : null;
}
