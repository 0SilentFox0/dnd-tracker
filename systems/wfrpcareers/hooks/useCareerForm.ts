'use client';

import { useState } from 'react';

import { useCreateCareer, useUpdateCareer } from './useCareers';

import { useContentSave, useUnsavedChangesGuard } from '@/lib/hooks/common';
import { editPatch } from '@/lib/hooks/systems-kit';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import type {
    CareerData,
    CareerFormData,
    CareerTierDef,
} from '@/systems/wfrpcareers/rules/types';

export const CAREER_TIERS = 4;

const emptyTier = (): CareerTierDef => ({
    name: '',
    characteristics: [],
    skills: [],
    talents: [],
    trappings: [],
});

export const careerFormValues = (career?: CareerData): CareerFormData => ({
    name: career?.name ?? '',
    icon: career?.icon ?? null,
    class: career?.class ?? null,
    tiers: Array.from(
        { length: CAREER_TIERS },
        (_, i) => career?.tiers[i] ?? emptyTier()
    ),
});

const trimmed = (data: CareerFormData): CareerFormData => ({
    ...data,
    name: data.name.trim(),
});

export function useCareerForm(campaignId: string, career?: CareerData) {
    const [data, set] = useState<CareerFormData>(() =>
        careerFormValues(career)
    );

    const create = useCreateCareer(campaignId);

    const update = useUpdateCareer(campaignId);

    const [seed] = useState(() => {
        const values = careerFormValues(career);

        return { payload: trimmed(values), stored: career };
    });

    const payload = trimmed(data);

    useUnsavedChangesGuard(
        !jsonEqual(seed.payload, payload) &&
            !create.isSuccess &&
            !update.isSuccess
    );

    const saveContent = useContentSave();

    /** false when the save waits: the window over a change made elsewhere was closed */
    const save = async () => {
        if (!career || !seed.stored) {
            await create.mutateAsync(payload);

            return true;
        }

        const patch = editPatch({
            before: seed.payload,
            after: payload,
            stored: seed.stored,
        });

        const written = await saveContent(patch, (body) =>
            update.mutateAsync({ careerId: career.id, data: body })
        );

        return !!written;
    };

    return {
        form: { data, set },
        save,
        isPending: create.isPending || update.isPending,
    };
}
