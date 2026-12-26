'use client';

import { useTranslations } from 'next-intl';

import { ArtifactForm } from './ArtifactForm';

import {
    ArtifactRarity,
    ArtifactSlot,
} from '@/lib/constants/content/artifacts';
import { useCreateArtifact } from '@/lib/hooks/artifacts';
import { useNavigateFresh } from '@/lib/hooks/common';
import type { ArtifactSetOption } from '@/types/content/artifacts';

interface ArtifactCreateFormProps {
    campaignId: string;
    artifactSets: ArtifactSetOption[];
}

export function ArtifactCreateForm({
    campaignId,
    artifactSets,
}: ArtifactCreateFormProps) {
    const t = useTranslations('artifacts.form');

    const tc = useTranslations('common.actions');

    const navigateFresh = useNavigateFresh();

    const create = useCreateArtifact(campaignId);

    return (
        <ArtifactForm
            campaignId={campaignId}
            artifactSets={artifactSets}
            mode="create"
            labels={{
                title: t('createTitle'),
                description: t('createDescription'),
                submit: t('createSubmit'),
                saving: tc('creating'),
                iconHint: t('createIconHint', { bucket: 'artifact-icons' }),
            }}
            initial={{
                name: '',
                description: '',
                rarity: ArtifactRarity.COMMON,
                slot: ArtifactSlot.ITEM,
                icon: '',
                setId: null,
                abilities: [],
                abilityIssues: [],
            }}
            actions={{
                cancelHref: `/campaigns/${campaignId}/dm/artifacts`,
                onSubmit: async (payload) => {
                    await create.mutateAsync({
                        ...payload,
                        description: payload.description ?? undefined,
                        setId: payload.setId ?? undefined,
                    });
                    navigateFresh(`/campaigns/${campaignId}/dm/artifacts`);
                },
            }}
        />
    );
}
