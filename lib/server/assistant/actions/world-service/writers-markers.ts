import { requireOwnedMap, requireOwnedMarker } from './state-common';
import {
    emitRemoved,
    markerRef,
    WriteArgs,
    WriteResult,
} from './writers-maps';

import 'server-only';
import {
    createWorldMarkerSchema,
    updateWorldMarkerSchema,
} from '@/lib/schemas/campaign/world';
import {
    createWorldMarker,
    deleteWorldMarker,
    updateWorldMarker,
} from '@/lib/server/world/map/marker-write';
import { toWorldMarker } from '@/lib/server/world/map/store';

export async function writeMarkersCreate({
    campaignId,
    input,
    emitWorldChanged,
}: WriteArgs): Promise<WriteResult> {
    const body = createWorldMarkerSchema.parse(input);

    await requireOwnedMap(campaignId, body.mapId);

    const row = await createWorldMarker(body);

    emitWorldChanged(body.mapId);

    return { data: toWorldMarker(row), affected: [markerRef(row)] };
}

export async function writeMarkersUpdate({
    campaignId,
    input,
    emitWorldChanged,
}: WriteArgs): Promise<WriteResult> {
    const row = await updateWorldMarker(
        await requireOwnedMarker(campaignId, String(input.markerId)),
        updateWorldMarkerSchema.parse(input.patch)
    );

    emitWorldChanged(row.mapId);

    return { data: toWorldMarker(row), affected: [markerRef(row)] };
}

export async function writeMarkersDelete({
    ctx,
    campaignId,
    input,
    emitWorldChanged,
}: WriteArgs): Promise<WriteResult> {
    const marker = await requireOwnedMarker(campaignId, String(input.markerId));

    emitRemoved(ctx, campaignId, await deleteWorldMarker(campaignId, marker));
    emitWorldChanged(marker.mapId);

    return { data: { ok: true }, affected: [markerRef(marker)] };
}
