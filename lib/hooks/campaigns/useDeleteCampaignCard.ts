'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { deleteCampaign } from '@/lib/api/campaigns';
import { useConfirm } from '@/lib/hooks/common';

export const CARD_FADE_MS = 250;

export function useDeleteCampaignCard(campaign: { id: string; name: string }) {
    const t = useTranslations('campaigns');

    const tc = useTranslations('common');

    const router = useRouter();

    const queryClient = useQueryClient();

    const confirm = useConfirm();

    const [removed, setRemoved] = useState(false);

    const [gone, setGone] = useState(false);

    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

    useEffect(() => () => clearTimeout(timer.current), []);

    const remove = useMutation({
        mutationFn: () => deleteCampaign(campaign.id),
        onSuccess: () => {
            queryClient.removeQueries({
                predicate: (q) => q.queryKey.includes(campaign.id),
            });
            setRemoved(true);
            timer.current = setTimeout(() => {
                setGone(true);
                router.refresh();
            }, CARD_FADE_MS);
        },
    });

    const ask = () =>
        confirm({
            title: t('settings.confirmDelete.title', { name: campaign.name }),
            description: t('settings.confirmDelete.description'),
            confirmLabel: tc('actions.delete'),
            destructive: true,
            onConfirm: () => remove.mutateAsync(),
        });

    return { removed, gone, ask, isPending: remove.isPending };
}
