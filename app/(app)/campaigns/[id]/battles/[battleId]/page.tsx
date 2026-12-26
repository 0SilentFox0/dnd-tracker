import { BattlePageClient } from './page-client';

import { PlayerViewGuard } from '@/components/common/shell/PlayerViewGuard';
import { getSessionUserId } from '@/lib/auth';
import { uiLayoutKeys } from '@/lib/hooks/battle-interface';
import { battleMapKeys } from '@/lib/hooks/battle-maps';
import { battleQueryKey } from '@/lib/hooks/battles';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { getMap } from '@/lib/server/battle-maps/library-service';
import { getSceneTiles } from '@/lib/server/battle-maps/player-tiles';
import { readBattleScene } from '@/lib/server/battles/read/battle';
import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { uiViewOf } from '@/lib/server/campaigns/ui-layout';
import { readOkJson } from '@/lib/utils/api/read-json';
import { isMapComposed } from '@/lib/utils/battle/fog/participant-visibility';
import type { BattleScene } from '@/types/api';

export default async function BattlePage({
    params,
}: {
    params: Promise<{ id: string; battleId: string }>;
}) {
    const { id, battleId } = await params;

    const [userId, { isDM, campaign }] = await Promise.all([
        getSessionUserId(),
        requireCampaignMember(id),
    ]);

    const battle = await readBattleScene({ id, battleId }).then((res) =>
        readOkJson<BattleScene>(res)
    );

    const ref = battle?.mapRef;

    const pinned = ref
        ? await getMap(ref.mapId, ref.version).catch(() => null)
        : null;

    const tiles =
        ref && pinned?.campaignId === id
            ? await getSceneTiles(ref, { battleId, isDM }).catch(() => null)
            : null;

    const edges =
        pinned?.campaignId === id && battle && !isMapComposed(battle)
            ? { walls: pinned.walls, bars: pinned.bars }
            : null;

    const client = (
        <PlayerViewGuard scope={{ kind: 'battle', id: battleId }}>
            <BattlePageClient
                campaignId={id}
                battleId={battleId}
                userId={userId}
            />
        </PlayerViewGuard>
    );

    return (
        <PrefetchedQuery
            queryKey={uiLayoutKeys.view(id)}
            data={uiViewOf(campaign)}
        >
            <PrefetchedQuery
                queryKey={battleQueryKey(id, battleId)}
                data={battle}
            >
                {ref ? (
                    <PrefetchedQuery
                        queryKey={battleMapKeys.edges(id, ref)}
                        data={edges}
                    >
                        <PrefetchedQuery
                            queryKey={battleMapKeys.tiles(
                                id,
                                ref.mapId,
                                ref.version
                            )}
                            data={tiles}
                        >
                            {client}
                        </PrefetchedQuery>
                    </PrefetchedQuery>
                ) : (
                    client
                )}
            </PrefetchedQuery>
        </PrefetchedQuery>
    );
}
