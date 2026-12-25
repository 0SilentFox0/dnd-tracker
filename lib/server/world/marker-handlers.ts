import { NextResponse } from 'next/server';

import {
    createWorldMarkerSchema,
    updateWorldMarkerSchema,
} from '@/lib/schemas/world';
import {
    cleanUpRemoved,
    ownedMap,
    ownedMarker,
} from '@/lib/server/world/map-handlers';
import { toWorldMarker } from '@/lib/server/world/map-store';
import {
    createWorldMarker,
    deleteWorldMarker,
    updateWorldMarker,
} from '@/lib/server/world/marker-write';
import { treeChange } from '@/lib/server/world/scene';
import { rowChange } from '@/lib/server/world/world-change';
import { publishWorldChanged } from '@/lib/server/world/world-events';
import { withDM } from '@/lib/utils/api/as-dm';
import { parseBody } from '@/lib/utils/api/parse-body';

export function createWorldMarkerHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'create world marker', async () => {
        const body = await parseBody(createWorldMarkerSchema, req);

        if (body instanceof NextResponse) return body;

        const map = await ownedMap(campaignId, body.mapId);

        if (map instanceof NextResponse) return map;

        const created = await createWorldMarker(body);

        publishWorldChanged(
            campaignId,
            body.mapId,
            rowChange('markers', created.id, null)
        );

        return NextResponse.json(toWorldMarker(created), { status: 201 });
    });
}

export function updateWorldMarkerHandler(
    req: Request,
    campaignId: string,
    markerId: string
) {
    return withDM(campaignId, 'update world marker', async () => {
        const owned = await ownedMarker(campaignId, markerId);

        if (owned instanceof NextResponse) return owned;

        const body = await parseBody(updateWorldMarkerSchema, req);

        if (body instanceof NextResponse) return body;

        const updated = await updateWorldMarker(owned, body);

        publishWorldChanged(
            campaignId,
            owned.mapId,
            rowChange('markers', markerId, toWorldMarker(owned))
        );

        return NextResponse.json(toWorldMarker(updated));
    });
}

export function deleteWorldMarkerHandler(campaignId: string, markerId: string) {
    return withDM(campaignId, 'delete world marker', async () => {
        const owned = await ownedMarker(campaignId, markerId);

        if (owned instanceof NextResponse) return owned;

        const change = owned.childMap
            ? await treeChange(campaignId, [owned.childMap.id])
            : rowChange('markers', markerId, toWorldMarker(owned));

        cleanUpRemoved(
            campaignId,
            await deleteWorldMarker(campaignId, owned)
        );
        publishWorldChanged(campaignId, owned.mapId, change);

        return NextResponse.json({ ok: true });
    });
}
