'use client';

import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';

import { DraftSaveStatus } from '../DraftSaveStatus';
import type { ProfileDraft, ProfileState, ProfileValues } from './types';

import { LoadingState, QueryState } from '@/components/common/states';
import { useRichPageImage } from '@/lib/hooks/world';

function Ready<V extends ProfileValues, R>({
    campaignId,
    imageTarget,
    response,
    useDraft,
    children,
}: {
    campaignId: string;
    imageTarget: 'unitProfile' | 'spellProfile';
    response: R;
    useDraft: (response: R) => ProfileDraft<V>;
    children: (state: ProfileState<V>) => ReactNode;
}) {
    const { values, edit, status, actions } = useDraft(response);

    const image = useRichPageImage(campaignId, imageTarget);

    return (
        <div className="space-y-6">
            {children({
                values,
                image,
                update: edit,
                canEdit: !status.readOnly,
            })}
            <DraftSaveStatus
                status={status}
                reload={() => void actions.reload()}
            />
        </div>
    );
}

export function ProfileLoader<V extends ProfileValues, R>({
    campaignId,
    imageTarget,
    query,
    loadingLabel,
    useDraft,
    children,
}: {
    campaignId: string;
    imageTarget: 'unitProfile' | 'spellProfile';
    query: UseQueryResult<R>;
    loadingLabel: string;
    useDraft: (response: R) => ProfileDraft<V>;
    children: (state: ProfileState<V>) => ReactNode;
}) {
    return (
        <QueryState query={query} loading={<LoadingState label={loadingLabel} />}>
            {(response) => (
                <Ready
                    campaignId={campaignId}
                    imageTarget={imageTarget}
                    response={response}
                    useDraft={useDraft}
                >
                    {children}
                </Ready>
            )}
        </QueryState>
    );
}
