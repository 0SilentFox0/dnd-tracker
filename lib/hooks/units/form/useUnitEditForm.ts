'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { useUnitFormFields } from './useUnitFormFields';

import {
    useConfirm,
    useContentSave,
    useUnsavedChangesGuard,
} from '@/lib/hooks/common';
import {
    useDeleteUnit,
    useUnit,
    useUpdateUnit,
} from '@/lib/hooks/units/useUnits';
import { editPatch } from '@/lib/utils/content/edit-patch';
import {
    buildUnitFormData,
    buildUnitUpdatePayload,
    emptyUnitFormDefaults,
} from '@/lib/utils/units/unit-form';
import type { Unit } from '@/types/units';

export function useUnitEditForm(campaignId: string, unitId: string) {
    const t = useTranslations('units.form');

    const tActions = useTranslations('common.actions');

    const confirm = useConfirm();

    const router = useRouter();

    const query = useUnit(campaignId, unitId);

    const update = useUpdateUnit(campaignId);

    const del = useDeleteUnit(campaignId);

    const fields = useUnitFormFields(campaignId, emptyUnitFormDefaults);

    const unit = query.data;

    const [syncedUnit, setSyncedUnit] = useState<Unit | undefined>(undefined);

    // Follow fresh server snapshots until the DM starts editing
    if (unit && unit !== syncedUnit && !fields.form.dirty) {
        setSyncedUnit(unit);
        fields.form.set(buildUnitFormData(unit));
    }

    useUnsavedChangesGuard(
        fields.form.dirty && !update.isSuccess && !del.isSuccess
    );

    const saveContent = useContentSave();

    const list = `/campaigns/${campaignId}/dm/units`;

    const hrefs = { view: `${list}/${unitId}`, list };

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!fields.abilities.valid || !syncedUnit) return;

        const patch = editPatch({
            before: buildUnitUpdatePayload(
                buildUnitFormData(syncedUnit),
                syncedUnit
            ),
            after: buildUnitUpdatePayload(fields.form.data, syncedUnit),
            stored: syncedUnit,
            groups: [['minTargets', 'maxTargets']],
        });

        try {
            const written = await saveContent(
                patch,
                (data) => update.mutateAsync({ unitId, data }),
                [['minTargets', 'maxTargets']]
            );

            if (written) router.push(hrefs.view);
        } catch {
            // the mutation holds the error
        }
    };

    const remove = async () => {
        const ok = await confirm({
            title: t('deleteConfirm'),
            confirmLabel: tActions('delete'),
            destructive: true,
            onConfirm: () => del.mutateAsync(unitId),
        });

        if (ok) router.push(hrefs.list);
    };

    return {
        ...fields,
        query,
        actions: { submit, remove },
        status: {
            isSaving: update.isPending,
            isDeleting: del.isPending,
            error: update.error as Error | null,
        },
        hrefs,
    };
}
