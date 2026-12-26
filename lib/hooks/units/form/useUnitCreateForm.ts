'use client';

import { useUnitFormFields } from './useUnitFormFields';

import { useFormGuard, useNavigateFresh } from '@/lib/hooks/common';
import { useCreateUnit } from '@/lib/hooks/units/useUnits';
import {
    buildUnitCreatePayload,
    emptyUnitFormDefaults,
} from '@/lib/utils/units/unit-form';

export function useUnitCreateForm(campaignId: string) {
    const navigateFresh = useNavigateFresh();

    const create = useCreateUnit(campaignId);

    const fields = useUnitFormFields(campaignId, emptyUnitFormDefaults);

    // stays busy after the answer until the list opens: a second click would create a copy
    const isSaving = create.isPending || create.isSuccess;

    useFormGuard(fields.form.dirty, create.isSuccess);

    const list = `/campaigns/${campaignId}/dm/units`;

    const hrefs = { view: list, list };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();

        if (isSaving || !fields.abilities.valid) return;

        create.mutate(buildUnitCreatePayload(fields.form.data), {
            onSuccess: () => navigateFresh(hrefs.list),
        });
    };

    return {
        ...fields,
        actions: { submit },
        status: {
            isSaving,
            error: create.error as Error | null,
        },
        hrefs,
    };
}
