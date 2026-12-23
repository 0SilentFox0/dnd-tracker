'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { usePutSpell } from './cache';
import { spellWriteScope } from './keys';

import { updateSpellAppearance } from '@/lib/api/spells';
import { useCrudMutation } from '@/lib/hooks/common';

export function useUpdateSpellAppearance(
    campaignId: string,
    spellId: string,
    initial: string
) {
    const t = useTranslations('spellEditor');

    const [data, set] = useState(initial);

    const mutation = useCrudMutation({
        scope: spellWriteScope(campaignId),
        mutationFn: (value: string) =>
            updateSpellAppearance(campaignId, spellId, value || null),
        onSuccess: usePutSpell(campaignId),
        errorText: t('appearance.saveFailed'),
    });

    return {
        draft: { data, set },
        status: { isSaving: mutation.isPending },
        saveText: (value: string) => mutation.mutate(value),
    };
}
