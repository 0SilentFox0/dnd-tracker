'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import type { UseQueryResult } from '@tanstack/react-query';

import { LoadingState, QueryState } from '@/components/common/states';
import { DraftSaveStatus } from '@/components/rich-page/DraftSaveStatus';
import type { ImageUploadPort } from '@/components/rich-page/types';
import { useUnitProfileDraft } from '@/lib/hooks/units';
import { useRichPageImage } from '@/lib/hooks/world';
import type {
    UnitProfileResponse,
    UnitProfileValues,
} from '@/types/unit-profile';

export interface UnitProfileState {
    values: UnitProfileValues;
    image: ImageUploadPort;
    update: (patch: Partial<UnitProfileValues>) => void;
    canEdit: boolean;
}

function Ready({
    campaignId,
    unitId,
    response,
    children,
}: {
    campaignId: string;
    unitId: string;
    response: UnitProfileResponse;
    children: (state: UnitProfileState) => ReactNode;
}) {
    const { values, edit, status, actions } = useUnitProfileDraft({
        campaignId,
        unitId,
        response,
    });

    const image = useRichPageImage(campaignId, 'unitProfile');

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

export function UnitProfileLoader({
    campaignId,
    unitId,
    query,
    children,
}: {
    campaignId: string;
    unitId: string;
    query: UseQueryResult<UnitProfileResponse>;
    children: (state: UnitProfileState) => ReactNode;
}) {
    const t = useTranslations('units.view');

    return (
        <QueryState query={query} loading={<LoadingState label={t('loading')} />}>
            {(response) => (
                <Ready
                    campaignId={campaignId}
                    unitId={unitId}
                    response={response}
                >
                    {children}
                </Ready>
            )}
        </QueryState>
    );
}
