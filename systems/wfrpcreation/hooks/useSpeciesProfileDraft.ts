'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useRaceProfiles, useSaveRaceProfile } from './useRaceProfiles';

import { useContentSave, useUnsavedChangesGuard } from '@/lib/hooks/common';
import { fieldFingerprint } from '@/lib/hooks/systems-kit';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import { parseProfile } from '@/systems/wfrp/rules/public';
import type { SpeciesProfile } from '@/systems/wfrpcreation/rules';

/** The edit of one species profile over the stored one, and its save */
export function useSpeciesProfileDraft(campaignId: string, raceId: string) {
    const t = useTranslations('wfrpCreation.editor');

    const profiles = useRaceProfiles(campaignId);

    const save = useSaveRaceProfile(campaignId);

    // `over`: the stored profile the edit was made from, what a save is compared with
    const [draft, setDraft] = useState<{
        data: SpeciesProfile;
        over: SpeciesProfile;
    }>();

    const [sent, setSent] = useState<SpeciesProfile>();

    const contentSave = useContentSave();

    const stored = useMemo(
        () =>
            parseProfile(
                profiles.data?.find((p) => p.raceId === raceId)?.profile
            ),
        [profiles.data, raceId]
    );

    const profile = draft?.data ?? stored;

    const saved = !!sent && jsonEqual(sent, profile);

    useUnsavedChangesGuard(!!draft && !saved && !jsonEqual(draft.data, stored));

    const edit = (patch: Partial<SpeciesProfile>) =>
        setDraft((prev) => ({
            data: { ...profile, ...patch },
            over: prev?.over ?? stored,
        }));

    const submit = async (parsed: SpeciesProfile) => {
        try {
            const result = await contentSave(
                {
                    profile: parsed,
                    _base: {
                        profile: fieldFingerprint(draft?.over ?? stored),
                    },
                },
                async ({ profile: next, _base }) =>
                    next
                        ? save.mutateAsync({
                              raceId,
                              profile: { ...next, _base },
                          })
                        : null,
                undefined,
                () => t('title')
            );

            if (!result) return;

            // theirs was chosen: the edit is given up for the stored profile
            if (!result.saved) {
                await profiles.refetch();
                setDraft(undefined);

                return;
            }

            const over = result.saved.profile;

            setSent(profile);
            setDraft((now) => now && { data: now.data, over });
        } catch {
            // the footer shows the refusal from the state of the request
        }
    };

    return { profiles, profile, edit, submit, saved, save };
}
