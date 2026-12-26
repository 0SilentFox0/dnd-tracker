'use client';

import { useState } from 'react';

import { useCreateBackground } from './useBackgrounds';

import type { BackgroundData, BackgroundFormData } from '@/systems/d20/types/backgrounds';

const EMPTY: BackgroundFormData = {
    name: '',
    icon: null,
    description: null,
    choices: [],
    skillProficiencies: [],
    toolProficiencies: [],
    originFeatId: null,
    equipmentText: null,
};

export function useCreateBackgroundForm(
    campaignId: string,
    onCreated: (background: BackgroundData) => void
) {
    const [data, set] = useState<BackgroundFormData>(EMPTY);

    const create = useCreateBackground(campaignId);

    const patch = (next: Partial<BackgroundFormData>) =>
        set((prev) => ({ ...prev, ...next }));

    const submit = (isCurrent: () => boolean = () => true) => {
        create.mutate(
            { ...data, name: data.name.trim() },
            {
                onSuccess: (background) => {
                    if (!isCurrent()) return;

                    set(EMPTY);
                    onCreated(background);
                },
            }
        );
    };

    return {
        form: { data, patch },
        status: {
            isSaving: create.isPending,
            canSubmit: data.name.trim() !== '',
        },
        actions: { submit },
    };
}
