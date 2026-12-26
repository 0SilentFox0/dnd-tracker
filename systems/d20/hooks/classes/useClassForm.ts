'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { useUpdateClass } from './index';

import {
    useContentSave,
    useNavigateFresh,
    useUnsavedChangesGuard,
} from '@/lib/hooks/common';
import {
    editPatch,
    useAbilityValidity,
} from '@/lib/hooks/systems-kit';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import { DEFAULT_SUBCLASS_LEVEL } from '@/systems/d20/constants/classes';
import type { ClassFormData } from '@/systems/d20/rules/classes/types';

export function buildClassBody(data: ClassFormData): ClassFormData {
    return {
        ...data,
        name: data.name.trim(),
        icon: data.icon?.trim() || null,
        color: data.color?.trim() || null,
        spellcastingAbility:
            data.caster === 'none' ? null : data.spellcastingAbility,
        ...(data.spellList !== undefined && {
            spellList:
                data.caster === 'none' ? null : data.spellList?.trim() || null,
        }),
        subclassLevel:
            data.subclasses.length > 0
                ? (data.subclassLevel ?? DEFAULT_SUBCLASS_LEVEL)
                : null,
    };
}

/** the server checks each of these together */
const CLASS_GROUPS = [
    ['caster', 'spellcastingAbility', 'spellList'],
    ['subclassLevel', 'subclasses'],
    ['columns', 'features', 'subclasses'],
];

export function useClassForm(
    campaignId: string,
    classId: string,
    initial: ClassFormData
) {
    const router = useRouter();

    const navigateFresh = useNavigateFresh();

    const update = useUpdateClass(campaignId);

    const [formData, setFormData] = useState<ClassFormData>(initial);

    const abilities = useAbilityValidity();

    const [seed] = useState(() => ({
        payload: buildClassBody(initial),
        stored: initial,
    }));

    const payload = buildClassBody(formData);

    useUnsavedChangesGuard(
        !jsonEqual(seed.payload, payload) && !update.isSuccess
    );

    const saveContent = useContentSave();

    const listHref = `/campaigns/${campaignId}/dm/classes`;

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!abilities.valid) return;

        const patch = editPatch({
            before: seed.payload,
            after: payload,
            stored: seed.stored,
            groups: CLASS_GROUPS,
        });

        try {
            const written = await saveContent(
                patch,
                (body) => update.mutateAsync({ classId, data: body }),
                CLASS_GROUPS
            );

            if (written) navigateFresh(listHref);
        } catch {
            // the mutation holds the error
        }
    };

    return {
        form: { data: formData, set: setFormData },
        abilities,
        status: { isSaving: update.isPending },
        actions: { submit, cancel: () => router.push(listHref) },
    };
}
