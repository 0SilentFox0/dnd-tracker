import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { characterKeys, characterWriteKeys } from './keys';

import { withdrawDraft } from '@/lib/api/characters';
import { useConfirm, useCrudMutation } from '@/lib/hooks/common';

export function useWithdrawDraft(campaignId: string, characterId: string) {
    const t = useTranslations('characters.draftBanner');

    const router = useRouter();

    const confirm = useConfirm();

    const mutation = useCrudMutation({
        mutationFn: () => withdrawDraft(campaignId, characterId),
        invalidateKeys: [
            ...characterWriteKeys(campaignId),
            characterKeys.sheet(campaignId),
        ],
        awaitInvalidation: true,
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
