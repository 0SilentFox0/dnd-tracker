'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { ArtifactForm } from './ArtifactForm';

import { SourceNotes } from '@/components/content-import/shared/SourceNotes';
import { useDeleteArtifact, useUpdateArtifact } from '@/lib/hooks/artifacts';
import { useContentSave, useNavigateFresh } from '@/lib/hooks/common';
import { useHasSourceNotes } from '@/lib/hooks/compendium-import';
import { artifactFormValues } from '@/lib/utils/artifacts/artifact-form';
import { editPatch } from '@/lib/utils/content/edit-patch';
import type {
    ArtifactData,
    ArtifactSetOption,
} from '@/types/content/artifacts';

interface ArtifactEditFormProps {
    campaignId: string;
    artifact: ArtifactData;
    artifactSets: ArtifactSetOption[];
}

export function ArtifactEditForm({
    campaignId,
    artifact,
    artifactSets,
}: ArtifactEditFormProps) {
    const t = useTranslations('artifacts.form');

    const tc = useTranslations('common.actions');

    const router = useRouter();

    const navigateFresh = useNavigateFresh();

    const [stored] = useState(artifact);

    const saveContent = useContentSave();

    // the server checks the stats against the slot
    const groups = [['slot', 'weapon', 'armor', 'item']];

    const update = useUpdateArtifact(campaignId);

    const remove = useDeleteArtifact(campaignId);

    const hasNotes = useHasSourceNotes(campaignId, 'artifacts', artifact.id);

    return (
        <ArtifactForm
            campaignId={campaignId}
            artifactSets={artifactSets}
            mode="edit"
            labels={{
                title: t('editTitle'),
                description: t('editDescription'),
                submit: tc('save'),
                saving: tc('saving'),
                iconHint: t('editIconHint', { bucket: 'artifact-icons' }),
            }}
            side={
                hasNotes ? (
                    <SourceNotes
                        campaignId={campaignId}
                        kind="artifacts"
                        targetId={artifact.id}
                    />
                ) : undefined
            }
            initial={{
                ...artifactFormValues(artifact),
                abilityIssues: artifact.abilityIssues,
            }}
            actions={{
                cancelHref: `/campaigns/${campaignId}/dm/artifacts`,
                onSubmit: async (payload, untouched) => {
                    const written = await saveContent(
                        editPatch({
                            before: untouched,
                            after: payload,
                            stored,
                            groups,
                        }),
                        (data) =>
                            update.mutateAsync({
                                artifactId: artifact.id,
                                data,
                            }),
                        groups
                    );

                    if (!written) return false;

                    navigateFresh(`/campaigns/${campaignId}/dm/artifacts`);
                },
                onDelete: async () => {
                    await remove.mutateAsync(artifact.id);
                    router.push(`/campaigns/${campaignId}/dm/artifacts`);
                    router.refresh();
                },
            }}
        />
    );
}
