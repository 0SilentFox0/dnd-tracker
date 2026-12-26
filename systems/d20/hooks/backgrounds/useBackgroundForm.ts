'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { useUpdateBackground } from './index';

import {
    useContentSave,
    useNavigateFresh,
    useUnsavedChangesGuard,
} from '@/lib/hooks/common';
import { editPatch } from '@/lib/hooks/systems-kit';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import type { BackgroundData, BackgroundFormData } from '@/systems/d20/types/backgrounds';

export function useBackgroundForm(
    campaignId: string,
    background: BackgroundData
) {
    const { id, ...initial } = background;

    const [data, set] = useState<BackgroundFormData>(initial);

    const [invalid, setInvalid] = useState(false);

    const router = useRouter();

    const navigateFresh = useNavigateFresh();

    const update = useUpdateBackground(campaignId);

    const [seed] = useState(() => ({
        payload: { ...initial, name: initial.name.trim() },
        stored: initial,
    }));

    const payload = { ...data, name: data.name.trim() };

    useUnsavedChangesGuard(
        !jsonEqual(seed.payload, payload) && !update.isSuccess
    );

    const saveContent = useContentSave();

    const href = `/campaigns/${campaignId}/dm/backgrounds`;

    const patch = (next: Partial<BackgroundFormData>) =>
        set((prev) => ({ ...prev, ...next }));

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (invalid) return;

        const patch = editPatch({
            before: seed.payload,
            after: payload,
            stored: seed.stored,
        });

        try {
            const written = await saveContent(patch, (body) =>
                update.mutateAsync({ backgroundId: id, data: body })
            );

            if (written) navigateFresh(href);
        } catch {
            // the mutation reports the failure itself
        }
    };

    return {
        form: { data, set, patch },
        validation: { invalid, setInvalid },
        status: { isSaving: update.isPending },
        actions: { submit, cancel: () => router.push(href) },
    };
}
