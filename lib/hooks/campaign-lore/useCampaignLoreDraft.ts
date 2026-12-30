'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import {
    useIsMutating,
    useMutation,
    useQueryClient,
} from '@tanstack/react-query';

import { campaignLoreKeys } from './keys';

import { getCampaignLore, saveCampaignLore } from '@/lib/api/campaign-lore';
import { LOCATION_AUTOSAVE_MS } from '@/lib/constants/campaign/world';
import { useVersionedDraft } from '@/lib/hooks/common/save/useVersionedDraft';
import type { CampaignLore, CampaignLoreUpdate } from '@/types/campaign/lore';

export type CampaignLoreDraftValues = Pick<CampaignLore, 'chapters'>;

/** True while a write is on its way, also one left behind by a closed editor */
export const useCampaignLoreSaving = (campaignId: string) =>
    useIsMutating({ mutationKey: campaignLoreKeys.save(campaignId) }) > 0;

/** `lore` seeds the draft once: mount the caller after `useCampaignLore` has data. */
export function useCampaignLoreDraft(campaignId: string, lore: CampaignLore) {
    const queryClient = useQueryClient();

    const t = useTranslations('richPage.draft');

    const { mutateAsync: save } = useMutation({
        mutationKey: campaignLoreKeys.save(campaignId),
        mutationFn: async (update: CampaignLoreUpdate) => {
            const { version } = await saveCampaignLore(campaignId, update);

            return { chapters: update.chapters, version };
        },
    });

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
                save(patch as CampaignLoreUpdate),
            read: () => getCampaignLore(campaignId),
            valuesOf: ({ chapters }: CampaignLore) => ({ chapters }),
            versionOf: (r: CampaignLore) => r.version,
            onSaved: cache,
            onReloaded: cache,
        };
    }, [campaignId, queryClient, save]);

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
