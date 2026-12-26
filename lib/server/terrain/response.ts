import { NextResponse } from 'next/server';

import { ifNoneMatch, weakEtag } from '@/lib/utils/api/response/etag';
import type { TerrainArtRecord } from '@/types/maps/terrain';

const REVALIDATE = 'private, max-age=0, must-revalidate';

export function terrainRecordResponse(
    req: Request,
    mapId: string,
    record: TerrainArtRecord
): NextResponse {
    const etag = weakEtag(
        mapId,
        'terrain',
        record.sceneVersion,
        record.bakedSceneVersion ?? 'none',
        record.bakedUrl ?? 'none'
    );

    const notModified = ifNoneMatch(req, etag);

    if (notModified) {
        notModified.headers.set('Cache-Control', REVALIDATE);

        return notModified as NextResponse;
    }

    return NextResponse.json(record, {
        headers: { ETag: etag, 'Cache-Control': REVALIDATE },
    });
}
