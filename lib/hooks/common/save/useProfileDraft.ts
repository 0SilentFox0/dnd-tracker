'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { type QueryKey, useQueryClient } from '@tanstack/react-query';

import { useVersionedDraft } from './useVersionedDraft';

import { LOCATION_AUTOSAVE_MS } from '@/lib/constants/campaign/world';
import type { PageFacts } from '@/types/campaign/rich-page';
import type { RichDoc } from '@/types/campaign/scenario';

interface ProfileValues {
    lore: RichDoc;
    facts: PageFacts;
    gallery: string[];
}

interface ProfileResponse {
    profile: ProfileValues & { version: number };
    canEdit: boolean;
}

const pick = ({ profile }: ProfileResponse): ProfileValues => ({
    lore: profile.lore,
    facts: profile.facts,
    gallery: profile.gallery,
});

/** The autosaved draft of a rich profile page; `api` must be stable */
export function useProfileDraft<R extends ProfileResponse>({
    response,
    api,
}: {
    response: R;
    api: {
        key: QueryKey;
        read: () => Promise<R>;
        write: (
            patch: Partial<ProfileValues> & { expectedVersion: number }
        ) => Promise<R>;
    };
}) {
    const queryClient = useQueryClient();

    const t = useTranslations('richPage.draft');

    const io = useMemo(() => {
        const setCache = (r: R) => queryClient.setQueryData(api.key, r);

        return {
            write: api.write,
            read: api.read,
            valuesOf: pick,
            versionOf: (r: R) => r.profile.version,
            onSaved: setCache,
            onReloaded: setCache,
        };
    }, [api, queryClient]);

    return useVersionedDraft<ProfileValues, R>({
        initial: {
            values: pick(response),
            version: response.profile.version,
            readOnly: !response.canEdit,
        },
        io,
        autosaveMs: LOCATION_AUTOSAVE_MS,
        text: { notSaved: t('notSaved'), reloadFailed: t('reloadFailed') },
    });
}
