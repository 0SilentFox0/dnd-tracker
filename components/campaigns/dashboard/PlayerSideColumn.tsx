import type { ReactNode } from 'react';

import { CampaignWorldPreview } from './CampaignWorldPreview';

import type { PlayerDashboardData } from '@/types/campaign/campaigns';

export function PlayerSideColumn({
    campaignId,
    worldMap,
    quests,
}: {
    campaignId: string;
    worldMap: PlayerDashboardData['worldMap'];
    quests: ReactNode;
}) {
    return (
        <aside className="min-w-0 lg:col-span-4">
            <div className="flex h-full flex-col gap-4">
                {quests}
                {worldMap && (
                    <div className="min-h-0 flex-1 [&>*]:h-full">
                        <CampaignWorldPreview
                            href={`/campaigns/${campaignId}/world`}
                            worldMap={worldMap}
                            flush
                        />
                    </div>
                )}
            </div>
        </aside>
    );
}
