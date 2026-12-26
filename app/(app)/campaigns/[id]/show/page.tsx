import { ShowPageClient } from './page-client';

import { PlayerViewGuard } from '@/components/common/shell/PlayerViewGuard';
import { showKeys } from '@/lib/hooks/show';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { readShow } from '@/lib/server/show/read-show';
import { readOkJson } from '@/lib/utils/api/read-json';
import type { ShowResponse, ShowSnapshot } from '@/types/media/show';

export default async function ShowPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    const [{ isDM, userId }, body] = await Promise.all([
        requireCampaignMember(id),
        readShow(id).then((res) => readOkJson<ShowResponse>(res)),
    ]);

    const seed: ShowSnapshot | null = body && {
        show: body.show,
        clockOffsetMs: null,
    };

    return (
        <PrefetchedQuery queryKey={showKeys.state(id)} data={seed}>
            <PlayerViewGuard scope={{ kind: 'show', id }}>
                <ShowPageClient campaignId={id} isDM={isDM} userId={userId} />
            </PlayerViewGuard>
        </PrefetchedQuery>
    );
}
