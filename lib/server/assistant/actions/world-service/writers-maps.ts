import type { ActionExecutionContext, TargetRef } from '../../types';
import { requireOwnedMap } from './state-common';

import 'server-only';
import { createWorldMapSchema, updateWorldMapSchema } from '@/lib/schemas/campaign/world';
import { toWorldMap } from '@/lib/server/world/map/store';
import {
    createWorldMap,
    deleteWorldMap,
    type RemovedWorld,
    updateWorldMap,
} from '@/lib/server/world/map/write';
import { jsonContent } from '@/lib/utils/common/records/json';

export type WriteArgs = {
    ctx: ActionExecutionContext;
    campaignId: string;
    input: Record<string, unknown>;
    emitWorldChanged: (mapId: string | null) => void;
};

export type WriteResult = { data: unknown; affected: TargetRef[] };

const mapRef = (row: { id: string; name: string }): TargetRef => ({
    domain: 'world-map',
    id: row.id,
    name: row.name,
});

export const markerRef = (row: { id: string; name: string }): TargetRef => ({
    domain: 'world-marker',
    id: row.id,
    name: row.name,
});

export const noteRef = (id: string): TargetRef => ({
    domain: 'world-note',
    id,
    name: 'World note',
});

export function emitRemoved(
    ctx: ActionExecutionContext,
    campaignId: string,
    { images, ...gone }: RemovedWorld
) {
    ctx.afterCommit({
        key: `world-delete:${ctx.intentId}`,
        kind: 'world-delete',
        payload: jsonContent({ campaignId, ...gone, files: images }),
    });
}

export async function writeMapsCreate({
    campaignId,
    input,
    emitWorldChanged,
}: WriteArgs): Promise<WriteResult> {
    const row = await createWorldMap(
        campaignId,
        createWorldMapSchema.parse(input)
    );

    emitWorldChanged(row.id);

    return { data: toWorldMap(row), affected: [mapRef(row)] };
}

export async function writeMapsUpdate({
    ctx,
    campaignId,
    input,
    emitWorldChanged,
}: WriteArgs): Promise<WriteResult> {
    const { row, released } = await updateWorldMap(
        campaignId,
        await requireOwnedMap(campaignId, String(input.mapId)),
        updateWorldMapSchema.parse(input.patch)
    );

    if (released.length > 0)
        ctx.afterCommit({
            key: `world-file:${ctx.intentId}`,
            kind: 'media-cleanup',
            payload: jsonContent({ campaignId, worldMapUrls: released }),
        });

    emitWorldChanged(row.id);

    return { data: toWorldMap(row), affected: [mapRef(row)] };
}

export async function writeMapsDelete({
    ctx,
    campaignId,
    input,
    emitWorldChanged,
}: WriteArgs): Promise<WriteResult> {
    const map = await requireOwnedMap(campaignId, String(input.mapId));

    const gone = await deleteWorldMap(campaignId, map.id);

    emitRemoved(ctx, campaignId, gone);
    emitWorldChanged(null);

    return {
        data: { ok: true, removed: gone.mapIds.length },
        affected: [mapRef(map)],
    };
}
