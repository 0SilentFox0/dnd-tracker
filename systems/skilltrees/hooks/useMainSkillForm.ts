'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { useDeleteMainSkill, useUpdateMainSkill } from './useMainSkills';

import {
    useContentSave,
    useNavigateFresh,
    useUnsavedChangesGuard,
} from '@/lib/hooks/common';
import {
    editPatch,
    useSpellGroups,
} from '@/lib/hooks/systems-kit';
import { errorMessage } from '@/lib/utils/common/error-message';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import {
    buildMainSkillPayload,
    mainSkillFormValues,
} from '@/systems/skilltrees/rules/form/payload';
import type { MainSkill, MainSkillFormData } from '@/systems/skilltrees/types';

export function useMainSkillForm(campaignId: string, mainSkill: MainSkill) {
    const t = useTranslations();

    const router = useRouter();

    const navigateFresh = useNavigateFresh();

    const update = useUpdateMainSkill(campaignId);

    const del = useDeleteMainSkill(campaignId);

    const { data: spellGroups = [] } = useSpellGroups(campaignId);

    const [formData, setFormData] = useState<MainSkillFormData>(() =>
        mainSkillFormValues(mainSkill)
    );

    const [error, setError] = useState<string | null>(null);

    const [seed] = useState(() => ({
        payload: buildMainSkillPayload(mainSkillFormValues(mainSkill)),
        stored: mainSkill,
    }));

    const payload = buildMainSkillPayload(formData);

    useUnsavedChangesGuard(
        !jsonEqual(seed.payload, payload) && !update.isSuccess && !del.isSuccess
    );

    const saveContent = useContentSave();

    const listHref = `/campaigns/${campaignId}/dm/system/main-skills`;

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!formData.name.trim()) {
            setError(t('common.form.nameRequired'));

            return;
        }

        setError(null);

        try {
            const patch = editPatch({
                before: seed.payload,
                after: payload,
                stored: seed.stored,
            });

            const written = await saveContent(patch, (data) =>
                update.mutateAsync({ mainSkillId: mainSkill.id, data })
            );

            if (written) navigateFresh(listHref);
        } catch (err) {
            setError(
                errorMessage(err, t('skills.mainSkills.list.updateFailed'))
            );
        }
    };

    const remove = async () => {
        if (await del.mutateOk(mainSkill.id)) navigateFresh(listHref);
    };

    return {
        form: {
            data: formData,
            set: (patch: Partial<MainSkillFormData>) =>
                setFormData((prev) => ({ ...prev, ...patch })),
        },
        spellGroups,
        status: {
            isSaving: update.isPending,
            isDeleting: del.isPending,
            error,
        },
        actions: { submit, remove, cancel: () => router.push(listHref) },
    };
}
