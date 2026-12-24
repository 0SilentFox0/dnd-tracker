'use client';

import { useTranslations } from 'next-intl';

import { useSheetMutation } from './useSheetMutation';

import { postPendingSettle } from '@/systems/wfrp/api/pending';

export function useSettlePending(campaignId: string, characterId: string) {
    const t = useTranslations('wfrpCorruption.errors');

    return useSheetMutation(
        campaignId,
        characterId,
        t('settleFailed'),
        (campaign: string, character: string, _body: void) =>
            postPendingSettle(campaign, character)
    );
}
