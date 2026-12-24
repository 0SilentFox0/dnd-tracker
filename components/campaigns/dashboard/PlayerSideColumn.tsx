import { CampaignWorldPreview } from './CampaignWorldPreview';

import { ActiveQuests } from '@/components/quests/ActiveQuests';
import type { PlayerDashboardData } from '@/types/campaigns';

export function PlayerSideColumn({
    campaignId,
    worldMap,
}: {
    campaignId: string;
    worldMap: PlayerDashboardData['worldMap'];
}) {
    return (
        <aside className="min-w-0 lg:col-span-4">
            <div className="flex h-full flex-col gap-4">
                <ActiveQuests campaignId={campaignId} isDM={false} />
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
