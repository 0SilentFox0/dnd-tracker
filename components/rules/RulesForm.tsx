'use client';

import type { ReactNode } from 'react';

import { ConversionDialog } from './magic/ConversionDialog';
import { RulesBook } from './RulesBook';

import { ErrorState, LoadingState } from '@/components/common/states';
import { useRulesForm } from '@/lib/hooks/rules-form';
import type { CampaignRulesView } from '@/types/campaign/campaigns';

export function RulesForm({
    campaignId,
    title,
    initial,
}: {
    campaignId: string;
    title: ReactNode;
    initial?: CampaignRulesView;
}) {
    const rules = useRulesForm(campaignId, { initial });

    if (rules.loadError)
        return <ErrorState error={rules.loadError} onRetry={rules.reload} />;

    if (rules.isLoading || !rules.form) return <LoadingState />;

    return (
        <>
            <RulesBook
                campaignId={campaignId}
                title={title}
                rules={rules}
                form={rules.form}
            />
            <ConversionDialog request={rules.conversion} />
        </>
    );
}
