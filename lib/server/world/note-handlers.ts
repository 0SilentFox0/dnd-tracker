import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    createWorldNoteSchema,
    updateWorldNoteSchema,
} from '@/lib/schemas/world';
import { listLayerInputs } from '@/lib/server/world/layer-store';
import { ownedMarker } from '@/lib/server/world/map-handlers';
import { readWorldMapDetail } from '@/lib/server/world/map-store';
import { toNote, toNoteRow } from '@/lib/server/world/note-store';
import {
    assertNoteVisibility,
    createWorldNote,
    deleteWorldNote,
    requireNote,
    updateWorldNote,
} from '@/lib/server/world/note-write';
import { activePlayerHeroes } from '@/lib/server/world/travel-store';
import {
    readViewerScope,
    shownMapIdOf,
} from '@/lib/server/world/view-handlers';
import { rowChange } from '@/lib/server/world/world-change';
import { publishWorldChanged } from '@/lib/server/world/world-events';
import { errorResponse } from '@/lib/utils/api/api-response';
import { withAccess } from '@/lib/utils/api/as-dm';
import { parseBody } from '@/lib/utils/api/parse-body';
import { visibleMarkerIds } from '@/lib/utils/world/player-view';

const forbidden = () => errorResponse(API_ERRORS.WORLD_NOTE_FORBIDDEN, 403);

async function markerVisibleToPlayer(
    campaignId: string,
    marker: { id: string; mapId: string },
    heroIds: string[],
    userId: string
): Promise<boolean> {
    const [{ reveals, allowed }, shownMapId] = await Promise.all([
        readViewerScope(campaignId, heroIds),
        shownMapIdOf(campaignId),
    ]);

    if (marker.mapId !== shownMapId && !allowed.has(marker.mapId)) return false;

    const detail = await readWorldMapDetail(marker.mapId);

    if (!detail) return false;

    const layers = await listLayerInputs(marker.mapId);

    return visibleMarkerIds({
        map: detail.map,
        markers: detail.markers,
        layers,
        reveals,
        viewer: { userId, heroIds },
    }).has(marker.id);
}

export function createNoteHandler(req: Request, campaignId: string) {
    return withAccess(campaignId, 'create world note', async (access) => {
        const body = await parseBody(createWorldNoteSchema, req);

        if (body instanceof NextResponse) return body;

        const marker = await ownedMarker(campaignId, body.markerId);

        if (marker instanceof NextResponse) return marker;

        let characterId: string | null = null;

        assertNoteVisibility(body.visibility, access.isDM);

        if (!access.isDM) {
            const heroIds = (
                await activePlayerHeroes(campaignId, {
                    controlledBy: access.userId,
                })
            ).map((h) => h.id);

            if (body.characterId && !heroIds.includes(body.characterId))
                return forbidden();

            if (
                !(await markerVisibleToPlayer(
                    campaignId,
                    marker,
                    heroIds,
                    access.userId
                ))
            )
                return forbidden();

            characterId = body.characterId ?? null;
        }

        const created = await createWorldNote({
            markerId: marker.id,
            authorUserId: access.userId,
            characterId,
            visibility: body.visibility,
            text: body.text,
        });

        if (created.visibility === 'public')
            publishWorldChanged(
                campaignId,
                marker.mapId,
                rowChange('notes', created.id, null)
            );

        return NextResponse.json(toNote(created, access.userId), {
            status: 201,
        });
    });
}

export function updateNoteHandler(
    req: Request,
    campaignId: string,
    noteId: string
) {
    return withAccess(campaignId, 'update world note', async (access) => {
        const note = await requireNote(campaignId, noteId, {
            userId: access.userId,
            moderates: false,
        });

        const body = await parseBody(updateWorldNoteSchema, req);

        if (body instanceof NextResponse) return body;

        const { row, announced } = await updateWorldNote(
            note,
            body,
            access.isDM
        );

        if (announced)
            publishWorldChanged(
                campaignId,
                note.marker.mapId,
                rowChange('notes', noteId, toNoteRow(note))
            );

        return NextResponse.json(toNote(row, access.userId));
    });
}

export function deleteNoteHandler(campaignId: string, noteId: string) {
    return withAccess(campaignId, 'delete world note', async (access) => {
        const note = await requireNote(campaignId, noteId, {
            userId: access.userId,
            moderates: access.isDM,
        });

        const { announced } = await deleteWorldNote(note);

        if (announced)
            publishWorldChanged(
                campaignId,
                note.marker.mapId,
                rowChange('notes', noteId, toNoteRow(note))
            );

        return NextResponse.json({ ok: true });
    });
}
