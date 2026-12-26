'use client';

import { type FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';

import { useUpdateSpellGroup } from './useSpells';

import { SPELL_GROUP_FALLBACK_COLOR } from '@/lib/constants/spell-groups';
import {
    useContentSave,
    useDraftState,
    useNavigateFresh,
    useNotify,
    useUnsavedChangesGuard,
} from '@/lib/hooks/common';
import { errorMessage } from '@/lib/utils/common/error-message';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import { editPatch } from '@/lib/utils/content/edit-patch';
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

    const [seed] = useState(() => ({
        form: {
            name: group.name,
            color: group.color ?? SPELL_GROUP_FALLBACK_COLOR,
            icon: group.icon ?? null,
        },
        stored: group,
    }));

    const { draft, set } = useDraftState(seed.form);

    const payload = { ...draft, name: draft.name.trim() };

    useUnsavedChangesGuard(
        !jsonEqual(seed.form, payload) && !update.isSuccess
    );

    const saveContent = useContentSave();

    const listHref = `/campaigns/${campaignId}/dm/spell-groups`;

    const submit = async (e: FormEvent) => {
        e.preventDefault();

        const patch = editPatch({
            before: seed.form,
            after: payload,
            stored: seed.stored,
        });

        try {
            const written = await saveContent(patch, (body) =>
                update.mutateAsync({ groupId: group.id, ...body })
            );

            if (written) navigateFresh(listHref);
        } catch (error) {
            void notify(errorMessage(error, saveFailed));
        }
    };

    return {
        form: { data: draft, set },
        status: { isSaving: update.isPending, canSubmit: !!draft.name.trim() },
        actions: { submit, cancel: () => router.push(listHref) },
    };
}
