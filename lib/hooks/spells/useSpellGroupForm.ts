'use client';

import { type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

import { useUpdateSpellGroup } from './useSpells';

import { SPELL_GROUP_FALLBACK_COLOR } from '@/lib/constants/spell-groups';
import { useDraftState, useNavigateFresh, useNotify } from '@/lib/hooks/common';
import { errorMessage } from '@/lib/utils/common/error-message';
import type { SpellGroup } from '@/types/spells';

export function useSpellGroupForm(
    campaignId: string,
    group: SpellGroup,
    saveFailed: string
) {
    const router = useRouter();

    const navigateFresh = useNavigateFresh();

    const notify = useNotify();

    const update = useUpdateSpellGroup(campaignId);

    const { draft, set } = useDraftState({
        name: group.name,
        color: group.color ?? SPELL_GROUP_FALLBACK_COLOR,
        icon: group.icon ?? (null as string | null),
    });

    const listHref = `/campaigns/${campaignId}/dm/spell-groups`;

    const submit = (e: FormEvent) => {
        e.preventDefault();

        update.mutate(
            {
                groupId: group.id,
                name: draft.name.trim(),
                color: draft.color,
                icon: draft.icon,
            },
            {
                onSuccess: () => navigateFresh(listHref),
                onError: (error) =>
                    void notify(errorMessage(error, saveFailed)),
            }
        );
    };

    return {
        form: { data: draft, set },
        status: { isSaving: update.isPending, canSubmit: !!draft.name.trim() },
        actions: { submit, cancel: () => router.push(listHref) },
    };
}
