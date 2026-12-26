'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';

import { worldKeys } from '../keys';
import { LOCATION_SUBJECTS } from './subjects';

import { LOCATION_AUTOSAVE_MS } from '@/lib/constants/campaign/world';
import { useVersionedDraft } from '@/lib/hooks/common/save/useVersionedDraft';
import type { WorldMapDetail } from '@/types/campaign/world';
import type {
    LocationPage,
    LocationPageResponse,
    LocationPageSaveResponse,
    LocationSubjectRef,
} from '@/types/campaign/world-location';

export type { DraftState as LocationDraftState } from '@/lib/hooks/common/save/useVersionedDraft';

export type LocationDraftValues = Pick<
    LocationPage,
    | 'bannerUrl'
    | 'kind'
    | 'lore'
    | 'facts'
    | 'inside'
    | 'gallery'
    | 'battleIds'
    | 'trackIds'
>;

const pick = (page: LocationPageResponse['page']): LocationDraftValues => ({
    bannerUrl: page.bannerUrl,
    kind: page.kind,
    lore: page.lore,
    facts: page.facts,
    inside: page.inside,
    gallery: page.gallery,
    battleIds: 'battleIds' in page ? page.battleIds : [],
    trackIds: 'trackIds' in page ? page.trackIds : [],
});

export function useLocationPageDraft({
    campaignId,
    subject: { kind, id: markerId },
    response,
}: {
    campaignId: string;
    subject: LocationSubjectRef;
    response: LocationPageResponse;
}) {
    const { read, write, key } = LOCATION_SUBJECTS[kind];

    const queryClient = useQueryClient();

    const t = useTranslations('richPage.draft');

    const io = useMemo(
        () => ({
            write: (patch: Partial<LocationDraftValues> & { expectedVersion: number }) =>
                write(campaignId, markerId, patch),
            read: () => read(campaignId, markerId),
            valuesOf: (r: LocationPageSaveResponse) => pick(r.page),
            versionOf: (r: LocationPageSaveResponse) => r.page.version,
            onSaved: (saved: LocationPageSaveResponse) => {
                queryClient.setQueryData<LocationPageResponse>(
                    key(campaignId, markerId),
                    (old) => (old ? { ...old, ...saved } : old)
                );

                const bannerUrl = saved.page.bannerUrl ?? undefined;

                queryClient.setQueriesData<WorldMapDetail>(
                    { queryKey: worldKeys.mapAll(campaignId) },
                    (map) =>
                        map?.markers.some(
                            (m) => m.id === markerId && m.bannerUrl !== bannerUrl
                        )
                            ? {
                                  ...map,
                                  markers: map.markers.map((m) =>
                                      m.id === markerId ? { ...m, bannerUrl } : m
                                  ),
                              }
                            : map
                );
            },
            onReloaded: (fresh: LocationPageSaveResponse) =>
                queryClient.setQueryData(key(campaignId, markerId), fresh),
        }),
        [campaignId, markerId, read, write, key, queryClient]
    );

    return useVersionedDraft<LocationDraftValues, LocationPageSaveResponse>({
        initial: {
            values: pick(response.page),
            version: response.page.version,
            readOnly: !response.canEdit,
        },
        io,
        autosaveMs: LOCATION_AUTOSAVE_MS,
        text: { notSaved: t('notSaved'), reloadFailed: t('reloadFailed') },
    });
}
