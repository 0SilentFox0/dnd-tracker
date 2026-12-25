'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { useUpdateFeat } from './useFeats';

import { useAbilityValidity } from '@/lib/hooks/abilities';
import { useCampaignRules } from '@/lib/hooks/campaigns';
import { useNavigateFresh } from '@/lib/hooks/common';
import { buildFeatPayload } from '@/lib/utils/feats/form';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { FeatFormData } from '@/types/choices';

export function useFeatForm(
    campaignId: string,
    featId: string,
    initial: FeatFormData
) {
    const router = useRouter();

    const navigateFresh = useNavigateFresh();

    const update = useUpdateFeat(campaignId);

    const [data, set] = useState<FeatFormData>(initial);

    const abilities = useAbilityValidity();

    const rules = useCampaignRules(campaignId);

    const advancement = !!rules.data && !!ruleSystemOf(rules.data).advancement;

    const listHref = `/campaigns/${campaignId}/dm/feats`;

    const submit = (e: React.FormEvent) => {
        e.preventDefault();

        if (!abilities.valid) return;

        update.mutate(
            { featId, data: buildFeatPayload(data) },
            { onSuccess: () => navigateFresh(listHref) }
        );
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
