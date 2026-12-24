'use client';

import { useTranslations } from 'next-intl';

import { useSheetMutation } from '@/systems/wfrp/hooks/public';
import {
    postCorruptionGrant,
    postCorruptionUndo,
} from '@/systems/wfrpcorruption/api/corruption';

export function useGrantCorruption(campaignId: string, characterId: string) {
    const t = useTranslations('wfrpCorruption.errors');

    return useSheetMutation(
        campaignId,
        characterId,
        t('grantFailed'),
        postCorruptionGrant
    );
}

export function useUndoCorruption(campaignId: string, characterId: string) {
    const t = useTranslations('wfrpCorruption.errors');

    return useSheetMutation(
        campaignId,
        characterId,
        t('undoFailed'),
        postCorruptionUndo
    );
}
