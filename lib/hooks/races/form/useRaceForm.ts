'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { useAbilityValidity } from '@/lib/hooks/abilities';
import {
    useContentSave,
    useFormGuard,
    useNavigateFresh,
} from '@/lib/hooks/common';
import { useUpdateRace } from '@/lib/hooks/races/useRaces';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import { editPatch } from '@/lib/utils/content/edit-patch';
import { rebaseForm } from '@/lib/utils/content/rebase-form';
import {
    buildRacePayload,
    getInitialRaceFormData,
} from '@/lib/utils/races/race-form';
import { toRace } from '@/lib/utils/races/to-race';
import type { Race, RaceFormData } from '@/types/content/races';

export function useRaceForm(campaignId: string, race: Race) {
    const raceId = race.id;

    const [seed, setSeed] = useState(() => ({
        form: getInitialRaceFormData(race),
        stored: race,
    }));

    const router = useRouter();

    const navigateFresh = useNavigateFresh();

    const update = useUpdateRace(campaignId);

    const [formData, setFormData] = useState<RaceFormData>(seed.form);

    const abilities = useAbilityValidity();

    const before = buildRacePayload(seed.form);

    const payload = buildRacePayload(formData);

    useFormGuard(!jsonEqual(before, payload), update.isSuccess);

    const saveContent = useContentSave();

    const listHref = `/campaigns/${campaignId}/dm/races`;

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!abilities.valid) return;

        const patch = editPatch({
            before,
            after: payload,
            stored: seed.stored,
        });

        try {
            const written = await saveContent(patch, (body) =>
                update.mutateAsync({ raceId, data: body })
            );

            if (!written) return;

            // the answer is the stored row: an edit is compared with its view
            const row = toRace(
                written.saved,
                written.saved
            );

            const next = getInitialRaceFormData(row);

            setSeed({ form: next, stored: row });
            setFormData((current) => rebaseForm(current, formData, next));
            navigateFresh(listHref);
        } catch {
            // the mutation holds the error
        }
    };

    return {
        form: { data: formData, set: setFormData },
        abilities,
        status: { isSaving: update.isPending, error: update.error },
        actions: { submit, cancel: () => router.push(listHref) },
    };
}
