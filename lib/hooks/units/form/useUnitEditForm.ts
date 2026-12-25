'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { useUnitFormFields } from './useUnitFormFields';

import { useConfirm, useUnsavedChangesGuard } from '@/lib/hooks/common';
import { useDeleteUnit, useUnit, useUpdateUnit } from '@/lib/hooks/units/useUnits';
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

    const list = `/campaigns/${campaignId}/dm/units`;

    const hrefs = { view: `${list}/${unitId}`, list };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();

        if (!fields.abilities.valid) return;

        update.mutate(
            { unitId, data: buildUnitUpdatePayload(fields.form.data, unit) },
            { onSuccess: () => router.push(hrefs.view) }
        );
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
