'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { useUpdateFeat } from './useFeats';

import { useAbilityValidity } from '@/lib/hooks/abilities';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import {
    useContentSave,
    useNavigateFresh,
    useUnsavedChangesGuard,
} from '@/lib/hooks/common';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import { editPatch } from '@/lib/utils/content/edit-patch';
import { buildFeatPayload } from '@/lib/utils/feats/form';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { FeatEntryForm } from '@/types/feats';

export function useFeatForm(
    campaignId: string,
    featId: string,
    initial: FeatEntryForm
) {
    const router = useRouter();

    const navigateFresh = useNavigateFresh();

    const update = useUpdateFeat(campaignId);

    const [data, set] = useState<FeatEntryForm>(initial);

    const abilities = useAbilityValidity();

    const [seed] = useState(() => ({
        payload: buildFeatPayload(initial),
        stored: initial,
    }));

    const payload = buildFeatPayload(data);

    useUnsavedChangesGuard(
        !jsonEqual(seed.payload, payload) && !update.isSuccess
    );

    const saveContent = useContentSave();

    const rules = useCampaignRules(campaignId);

    const advancement = !!rules.data && !!ruleSystemOf(rules.data).advancement;

    const listHref = `/campaigns/${campaignId}/dm/feats`;

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!abilities.valid) return;

        const patch = editPatch({
            before: seed.payload,
            after: payload,
            stored: seed.stored,
        });

        try {
            const written = await saveContent(patch, (body) =>
                update.mutateAsync({ featId, data: body })
            );

            if (written) navigateFresh(listHref);
        } catch {
            // the mutation holds the error
        }
    };

    return {
        form: { data, set },
        abilities,
        status: {
            isSaving: update.isPending,
            advancement,
            error: update.error,
        },
        actions: { submit, cancel: () => router.push(listHref) },
    };
}
