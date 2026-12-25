'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useDeleteCampaign, useUpdateCampaign } from './useCampaignMutations';

import { useConfirm } from '@/lib/hooks/common';
import type { CampaignSettings } from '@/types/campaigns';

const toFields = (c: CampaignSettings) => ({
    ...c,
    description: c.description || '',
});

type Fields = ReturnType<typeof toFields>;

const toBody = (fields: Fields) => ({
    ...fields,
    name: fields.name.trim(),
    description: fields.description.trim() || null,
});

/** Only what this form changed: the rest may have been saved in another tab meanwhile */
function changedSettings(
    seed: Fields,
    next: Fields
): Partial<CampaignSettings> {
    const before: Record<string, unknown> = toBody(seed);

    return Object.fromEntries(
        Object.entries(toBody(next)).filter(([k, v]) => before[k] !== v)
    );
}

export interface CampaignSettingsForm {
    fields: Fields;
    set: <K extends keyof Fields>(key: K, value: Fields[K]) => void;
    /** A save or a removal is under way */
    pending: boolean;
    removing: boolean;
    error: string | null;
    save: () => void;
    remove: () => Promise<void>;
}

export function useCampaignSettingsForm(
    campaignId: string,
    campaign: CampaignSettings,
    onSaved: () => void
): CampaignSettingsForm {
    const t = useTranslations('campaigns');

    const tc = useTranslations('common');

    const update = useUpdateCampaign(campaignId);

    const remove = useDeleteCampaign(campaignId);

    const confirm = useConfirm();

    const [seed, setSeed] = useState(() => toFields(campaign));

    const [fields, setFields] = useState(seed);

    const [error, setError] = useState<string | null>(null);

    const showError = (fallback: string) => (err: unknown) =>
        setError(err instanceof Error ? err.message : fallback);

    return {
        fields,
        set: (key, value) => setFields((prev) => ({ ...prev, [key]: value })),
        pending: update.isPending || remove.isPending,
        removing: remove.isPending,
        error,
        save: () => {
            setError(null);

            const changed = changedSettings(seed, fields);

            if (Object.keys(changed).length === 0) return onSaved();

            update.mutate(changed, {
                onSuccess: () => {
                    setSeed(fields);
                    onSaved();
                },
                onError: showError(tc('form.saveFailed')),
            });
        },
        remove: async () => {
            const ok = await confirm({
                title: t('settings.confirmDelete.title', {
                    name: campaign.name,
                }),
                description: t('settings.confirmDelete.description'),
                confirmLabel: tc('actions.delete'),
                destructive: true,
            });

            if (!ok) return;

            setError(null);
            remove.mutate(undefined, {
                onError: showError(t('settings.deleteFailed')),
            });
        },
    };
}
