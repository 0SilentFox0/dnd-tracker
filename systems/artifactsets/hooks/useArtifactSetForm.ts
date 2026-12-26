'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useDeleteArtifactSet, useSaveArtifactSet } from './useArtifactSets';

import {
    useConfirm,
    useContentSave,
    useNavigateFresh,
    useUnsavedChangesGuard,
} from '@/lib/hooks/common';
import {
    abilitySaveError,
    editPatch,
    useAbilityValidity,
    useArtifactsList,
    useTranslator,
} from '@/lib/hooks/systems-kit';
import type { Ability } from '@/lib/utils/battle/kit';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import {
    artifactSetEditView,
    buildArtifactSetPayload,
    filterArtifactsSelectableForSet,
    setFormFields,
} from '@/systems/artifactsets/rules/set-form';

export interface ArtifactSetFormInitial {
    name?: string;
    description?: string | null;
    icon?: string | null;
    setBonus?: { name?: string; description?: string };
    abilities?: Ability[];
    artifactIds?: string[];
}

export function useArtifactSetForm({
    campaignId,
    setId,
    initial,
}: {
    campaignId: string;
    setId?: string;
    initial: ArtifactSetFormInitial;
}) {
    const t = useTranslations();

    const ta = useTranslator('abilityEditor');

    const confirm = useConfirm();

    const navigateFresh = useNavigateFresh();

    const save = useSaveArtifactSet(campaignId, setId);

    const del = useDeleteArtifactSet(campaignId);

    const { data: artifacts = [] } = useArtifactsList(campaignId);

    const [seed] = useState(() => ({
        fields: setFormFields(initial),
        payload: buildArtifactSetPayload(
            setFormFields(initial),
            initial.artifactIds ?? []
        ),
        stored: artifactSetEditView(initial),
    }));

    const [fields, setFields] = useState(seed.fields);

    const [selectedIds, setSelectedIds] = useState(
        () => new Set(initial.artifactIds ?? [])
    );

    const abilities = useAbilityValidity();

    const [error, setError] = useState<string | null>(null);

    const selectableArtifacts = useMemo(
        () => filterArtifactsSelectableForSet(artifacts, setId),
        [artifacts, setId]
    );

    const setField = <K extends keyof typeof fields>(
        key: K,
        value: (typeof fields)[K]
    ) => setFields((prev) => ({ ...prev, [key]: value }));

    const toggleArtifact = (id: string) =>
        setSelectedIds((prev) => {
            const next = new Set(prev);

            if (next.has(id)) next.delete(id);
            else next.add(id);

            return next;
        });

    const payload = buildArtifactSetPayload(fields, selectedIds);

    useUnsavedChangesGuard(
        !jsonEqual(seed.payload, payload) && !save.isSuccess && !del.isSuccess
    );

    const saveContent = useContentSave();

    const listHref = `/campaigns/${campaignId}/dm/system/artifact-sets`;

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!abilities.valid) return;

        if (!fields.name.trim()) {
            setError(t('artifacts.sets.form.nameRequired'));

            return;
        }

        setError(null);

        try {
            if (setId) {
                const patch = editPatch({
                    before: seed.payload,
                    after: payload,
                    stored: seed.stored,
                });

                if (
                    !(await saveContent(patch, (body) =>
                        // an edit carries the changed fields only
                        save.mutateAsync(body as typeof payload)
                    ))
                )
                    return;
            } else await save.mutateAsync(payload);

            navigateFresh(listHref);
        } catch (err) {
            setError(abilitySaveError(err, t('common.form.saveFailed'), ta));
        }
    };

    const remove = async () => {
        if (!setId) return;

        const ok = await confirm({
            title: t('artifacts.sets.list.confirmDelete'),
            confirmLabel: t('common.actions.delete'),
            destructive: true,
            onConfirm: () => del.mutateAsync(setId),
        });

        if (ok) navigateFresh(listHref);
    };

    return {
        form: { data: fields, set: setField },
        members: {
            selectedIds,
            selectable: selectableArtifacts,
            toggle: toggleArtifact,
        },
        abilities,
        status: { isBusy: save.isPending || del.isPending, error },
        actions: { submit, remove },
    };
}
