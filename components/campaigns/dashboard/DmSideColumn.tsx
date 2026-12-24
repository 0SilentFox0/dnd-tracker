import { CampaignRecentSession } from './CampaignRecentSession';
import { DmPrepPanel } from './DmPrepPanel';

import { ActiveQuests } from '@/components/quests/ActiveQuests';
import type { DmDashboardData } from '@/types/campaigns';

export function DmSideColumn({
    campaignId,
    data,
}: {
    campaignId: string;
    data: DmDashboardData;
}) {
    return (
        <aside className="min-w-0 lg:col-span-4">
            <div className="flex h-full flex-col gap-4 [&>*:first-child]:flex-1">
                <ActiveQuests campaignId={campaignId} isDM />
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
