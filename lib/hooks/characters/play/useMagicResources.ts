'use client';

import { useTranslations } from 'next-intl';

import { useEditResources } from '@/lib/hooks/characters/play/useOutOfCombat';

export function useMagicResources(campaignId: string, characterId: string) {
    const t = useTranslations('characterProfile.magic');

    const edit = useEditResources(campaignId, characterId);

    const prepare = useEditResources(
        campaignId,
        characterId,
        t('prepareFailed')
    );

    return {
        setMana: (pool: { key: string; max: number }, left: number) =>
            void edit.mutateOk({ charges: { [pool.key]: pool.max - left } }),
        saveCopies: (copies: Record<string, number>) =>
            prepare.mutateOk({ copies }),
        isPending: edit.isPending || prepare.isPending,
    };
}
