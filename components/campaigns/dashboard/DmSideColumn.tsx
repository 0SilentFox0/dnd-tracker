import type { ReactNode } from 'react';

import { CampaignRecentSession } from './CampaignRecentSession';
import { DmPrepPanel } from './DmPrepPanel';

import type { DmDashboardData } from '@/types/campaign/campaigns';

export function DmSideColumn({
    campaignId,
    data,
    quests,
}: {
    campaignId: string;
    data: DmDashboardData;
    quests: ReactNode;
}) {
    return (
        <aside className="min-w-0 lg:col-span-4">
            <div className="flex h-full flex-col gap-4 [&>*:first-child]:flex-1">
                {quests}
                <DmPrepPanel campaignId={campaignId} data={data} />
                <CampaignRecentSession
                    campaignId={campaignId}
                    session={data.latestSession}
                    gameSession={data.lastGameSession}
                />
            </div>
        </aside>
    );
}
