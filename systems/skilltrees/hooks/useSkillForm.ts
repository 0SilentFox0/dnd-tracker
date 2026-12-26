'use client';

import { type FormEvent, useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { useMainSkills } from './useMainSkills';
import { useCreateSkill, useDeleteSkill, useUpdateSkill } from './useSkills';

import {
    useContentSave,
    useNavigateFresh,
    useUnsavedChangesGuard,
} from '@/lib/hooks/common';
import {
    abilitySaveError,
    editPatch,
    useAbilityValidity,
    useTranslator,
} from '@/lib/hooks/systems-kit';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import { skillEditView } from '@/systems/skilltrees/rules/form/edit-view';
import { initialSkillFormValues } from '@/systems/skilltrees/rules/form/normalize';
import { buildSkillFormPayload } from '@/systems/skilltrees/rules/form/payload';
import type {
    MainSkill,
    Skill,
    SkillFormBinding,
    SkillFormValues,
} from '@/systems/skilltrees/types';

export function useSkillForm(
    campaignId: string,
    {
        initialData,
        initialMainSkills,
    }: { initialData?: Skill; initialMainSkills?: MainSkill[] } = {}
) {
    const t = useTranslations('common.form');

    const ta = useTranslator('abilityEditor');

    const router = useRouter();

    const navigateFresh = useNavigateFresh();

    const { data: mainSkillsFromApi = [] } = useMainSkills(campaignId, {
        enabled: initialMainSkills === undefined,
    });

    const mainSkills = initialMainSkills ?? mainSkillsFromApi;

    const create = useCreateSkill(campaignId);

    const update = useUpdateSkill(campaignId);

    const del = useDeleteSkill(campaignId);

    const [values, setValues] = useState<SkillFormValues>(() =>
        initialSkillFormValues(initialData)
    );

    const [error, setError] = useState<string | null>(null);

    const validity = useAbilityValidity();

    const [seed] = useState(() => ({
        payload: buildSkillFormPayload(initialSkillFormValues(initialData)),
        stored: initialData && skillEditView(initialData),
    }));

    useUnsavedChangesGuard(
        !jsonEqual(seed.payload, buildSkillFormPayload(values)) &&
            !create.isSuccess &&
            !update.isSuccess &&
            !del.isSuccess
    );

    const saveContent = useContentSave();

    const set = useCallback<SkillFormBinding['set']>(
        (key, value) => setValues((prev) => ({ ...prev, [key]: value })),
        []
    );

    const listHref = `/campaigns/${campaignId}/dm/system/skills`;

    const submit = async (event: FormEvent) => {
        event.preventDefault();

        if (!values.name.trim()) {
            setError(t('nameRequired'));

            return;
        }

        if (!validity.valid) return;

        setError(null);

        try {
            const payload = buildSkillFormPayload(values);

            if (initialData && seed.stored) {
                const patch = editPatch({
                    before: seed.payload,
                    after: payload,
                    stored: seed.stored,
                });

                const written = await saveContent(patch, (data) =>
                    update.mutateAsync({ skillId: initialData.id, data })
                );

                if (!written) return;
            } else await create.mutateAsync(payload);

            navigateFresh(listHref);
        } catch (err) {
            setError(
                abilitySaveError(
                    err,
                    initialData ? t('updateFailed') : t('createFailed'),
                    ta
                )
            );
        }
    };

    const remove = async () => {
        if (initialData && (await del.mutateOk(initialData.id)))
            navigateFresh(listHref);
    };

    return {
        form: { data: values, set } satisfies SkillFormBinding,
        mainSkills,
        abilities: { ...validity, issues: initialData?.abilityIssues ?? [] },
        status: {
            isSaving: create.isPending || update.isPending,
            isDeleting: del.isPending,
            error,
            isEdit: !!initialData,
        },
        actions: { submit, remove, cancel: () => router.push(listHref) },
    };
}
