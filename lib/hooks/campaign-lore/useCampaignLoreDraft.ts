'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';

import { campaignLoreKeys } from './keys';

import { getCampaignLore, saveCampaignLore } from '@/lib/api/campaign-lore';
import { LOCATION_AUTOSAVE_MS } from '@/lib/constants/campaign/world';
import { useVersionedDraft } from '@/lib/hooks/common/save/useVersionedDraft';
import type { CampaignLore, CampaignLoreUpdate } from '@/types/campaign/lore';

export type CampaignLoreDraftValues = Pick<CampaignLore, 'chapters'>;

/** `lore` seeds the draft once: mount the caller after `useCampaignLore` has data. */
export function useCampaignLoreDraft(campaignId: string, lore: CampaignLore) {
    const queryClient = useQueryClient();

    const t = useTranslations('richPage.draft');

    const io = useMemo(() => {
        const cache = (saved: CampaignLore) =>
            queryClient.setQueryData(
                campaignLoreKeys.detail(campaignId),
                saved
            );

        return {
            write: (
                patch: Partial<CampaignLoreDraftValues> & {
                    expectedVersion: number;
                }
            ) =>
                // the draft sends changed keys only, and there is just one
                saveCampaignLore(campaignId, patch as CampaignLoreUpdate),
            read: () => getCampaignLore(campaignId),
            valuesOf: ({ chapters }: CampaignLore) => ({ chapters }),
            versionOf: (r: CampaignLore) => r.version,
            onSaved: cache,
            onReloaded: cache,
        };
    }, [campaignId, queryClient]);

    return useVersionedDraft<CampaignLoreDraftValues, CampaignLore>({
        initial: {
            values: { chapters: lore.chapters },
            version: lore.version,
            readOnly: false,
        },
        io,
        autosaveMs: LOCATION_AUTOSAVE_MS,
        text: { notSaved: t('notSaved'), reloadFailed: t('reloadFailed') },
    });
}
