'use client';

import { useTranslations } from 'next-intl';

import { useSheetMutation } from './useSheetMutation';

import { postPendingSettle } from '@/systems/wfrp/api/pending';

export function useSettlePending(campaignId: string, characterId: string) {
    const t = useTranslations('characterProfile.wfrp.pending');

    return useSheetMutation(
        campaignId,
        characterId,
        t('failed'),
        (campaign: string, character: string, _body: void) =>
            postPendingSettle(campaign, character)
    );
}
