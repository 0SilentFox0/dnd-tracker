import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    worldDiscardUploadSchema,
    worldUploadRequestSchema,
} from '@/lib/schemas/campaign/world';
import { discardUnusedLocationFile } from '@/lib/server/world/location/file-discard';
import { terrainFileInUse, worldImageInUse } from '@/lib/server/world/map/store';
import {
    createLocationUploadTicket,
    createLoreUploadTicket,
    createSpellProfileUploadTicket,
    createTerrainMaskUploadTicket,
    createUnitProfileUploadTicket,
    createWorldMapUploadTicket,
    ownedLocationPath,
    ownedLorePath,
    ownedSpellProfilePath,
    ownedTerrainMaskPath,
    ownedUnitProfilePath,
    ownedWorldMapPath,
    removeTerrainMaskFiles,
    removeWorldMapFiles,
} from '@/lib/supabase/storage/world-map-storage';
import { withDM } from '@/lib/utils/api/access/as-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { limitUploadTicket } from '@/lib/utils/api/request/upload-limit';
import { errorResponse } from '@/lib/utils/api/response/api-response';

export function issueWorldUploadHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'issue world map upload', async (access) => {
        const body = await parseBody(worldUploadRequestSchema, req);

        if (body instanceof NextResponse) return body;

        const blocked = await limitUploadTicket(
            access.userId,
            `world-${body.kind}-upload`
        );

        if (blocked) return blocked;

        const issue = {
            map: createWorldMapUploadTicket,
            location: createLocationUploadTicket,
            unitProfile: createUnitProfileUploadTicket,
            spellProfile: createSpellProfileUploadTicket,
            terrainMask: createTerrainMaskUploadTicket,
            campaignLore: createLoreUploadTicket,
        }[body.kind];

        const ticket = await issue(campaignId, body.contentType);

        return ticket.ok
            ? NextResponse.json(ticket.value)
            : errorResponse(ticket.message, 500);
    });
}

export function discardWorldUploadHandler(req: Request, campaignId: string) {
    return withDM(campaignId, 'discard world map upload', async () => {
        const body = await parseBody(worldDiscardUploadSchema, req);

        if (body instanceof NextResponse) return body;

        if (ownedLocationPath(campaignId, body.imageUrl)) {
            await discardUnusedLocationFile(campaignId, body.imageUrl);

            return NextResponse.json({ ok: true });
        }

        if (
            ownedUnitProfilePath(campaignId, body.imageUrl) ||
            ownedSpellProfilePath(campaignId, body.imageUrl) ||
            ownedLorePath(campaignId, body.imageUrl)
        )
            return NextResponse.json({ ok: true });

        if (ownedTerrainMaskPath(campaignId, body.imageUrl)) {
            if (!(await terrainFileInUse(body.imageUrl)))
                await removeTerrainMaskFiles(campaignId, [body.imageUrl]);

            return NextResponse.json({ ok: true });
        }

        if (!ownedWorldMapPath(campaignId, body.imageUrl))
            return errorResponse(API_ERRORS.WORLD_IMAGE_FOREIGN, 400);

        if (!(await worldImageInUse(campaignId, body.imageUrl)))
            await removeWorldMapFiles(campaignId, [body.imageUrl]);

        return NextResponse.json({ ok: true });
    });
}
