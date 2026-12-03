import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';

import { characterKeys, characterWriteKeys } from './keys';

import { withdrawDraft } from '@/lib/api/characters';
import { useConfirm, useCrudMutation } from '@/lib/hooks/common';

export function useWithdrawDraft(campaignId: string, characterId: string) {
    const t = useTranslations('characters.draftBanner');

    const router = useRouter();

    const queryClient = useQueryClient();

    const confirm = useConfirm();

    const mutation = useCrudMutation({
        mutationFn: () => withdrawDraft(campaignId, characterId),
        invalidateKeys: characterWriteKeys(campaignId),
        awaitInvalidation: true,
        // the draft is gone: drop its caches instead of refetching them into a 404
        onSuccess: () => {
            queryClient.removeQueries({
                queryKey: characterKeys.sheet(campaignId, characterId),
            });
            queryClient.removeQueries({
                queryKey: characterKeys.detail(campaignId, characterId),
            });
        },
    });

    const withdraw = () =>
        confirm({
            title: t('withdrawTitle'),
            description: t('withdrawDescription'),
            confirmLabel: t('withdraw'),
            destructive: true,
            onConfirm: async () => {
                await mutation.mutateAsync();
                router.push(`/campaigns/${campaignId}/character`);
            },
        });

    return { withdraw, isPending: mutation.isPending };
}
