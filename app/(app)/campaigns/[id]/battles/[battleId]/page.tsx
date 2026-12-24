import { BattlePageClient } from './page-client';

import { PlayerViewGuard } from '@/components/common/shell/PlayerViewGuard';
import { getSessionUserId } from '@/lib/auth';
import { battleMapKeys } from '@/lib/hooks/battle-maps';
import { battleQueryKey } from '@/lib/hooks/battles';
import { PrefetchedQuery } from '@/lib/providers/prefetched-query';
import { getMap } from '@/lib/server/battle-maps/library-service';
import { getPlayerTiles } from '@/lib/server/battle-maps/player-tiles';
import { getTileChunks } from '@/lib/server/battle-maps/tiles-service';
import { readBattleScene } from '@/lib/server/battles/read-battle';
import { requireCampaignMember } from '@/lib/server/campaigns/access';
import { readOkJson } from '@/lib/utils/api/read-json';
import type { BattleScene } from '@/types/api';
import type { BattleMapRef } from '@/types/battle-grid';
import type { BattleMapTileChunks } from '@/types/battle-map';

async function readTiles(
    { mapId, version }: BattleMapRef,
    playerBattleId: string | null
): Promise<BattleMapTileChunks | null> {
    if (playerBattleId) return getPlayerTiles(mapId, version, [playerBattleId]);

    const chunks = await getTileChunks(mapId, version);

    return chunks && { version, chunks };
}

export default async function BattlePage({
    params,
}: {
    params: Promise<{ id: string; battleId: string }>;
}) {
    const { id, battleId } = await params;

    const [userId] = await Promise.all([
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
            ? await readTiles(ref, battle.isDM ? null : battleId).catch(
                  () => null
              )
            : null;

    const edges =
        ref && pinned?.campaignId === id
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
        <PrefetchedQuery queryKey={battleQueryKey(id, battleId)} data={battle}>
            {ref && edges ? (
                <PrefetchedQuery
                    queryKey={battleMapKeys.edges(id, ref)}
                    data={edges}
                >
                    {tiles ? (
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
                    ) : (
                        client
                    )}
                </PrefetchedQuery>
            ) : (
                client
            )}
        </PrefetchedQuery>
    );
}
