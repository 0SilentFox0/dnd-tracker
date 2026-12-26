import { NextResponse } from 'next/server';

import { ownedEnemyPin } from '@/lib/server/world/location/enemy-handlers';
import { saveSubjectPage } from '@/lib/server/world/location/page-handlers';
import { readLocationPage } from '@/lib/server/world/location/page-store';
import { withDM } from '@/lib/utils/api/access/as-dm';
import type { LocationPageResponse } from '@/types/campaign/world-location';

/** Enemy pages are DM-only: players get the same 403 as every other DM endpoint. */
export function getEnemyPageHandler(campaignId: string, enemyId: string) {
    return withDM(campaignId, 'read enemy page', async () => {
        const owned = await ownedEnemyPin(campaignId, enemyId);

        if (owned instanceof NextResponse) return owned;

        const body: LocationPageResponse = {
            page: await readLocationPage({ enemyPinId: enemyId }),
            canEdit: true,
            collected: { childMap: null, markers: [], quests: [] },
        };

        return NextResponse.json(body);
    });
}

export function putEnemyPageHandler(
    req: Request,
    campaignId: string,
    enemyId: string
) {
    return withDM(campaignId, 'save enemy page', async () => {
        const owned = await ownedEnemyPin(campaignId, enemyId);

        if (owned instanceof NextResponse) return owned;

        return saveSubjectPage(req, campaignId, { enemyPinId: enemyId });
    });
}
