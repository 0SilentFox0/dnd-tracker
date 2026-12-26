import { after, NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { copySlidesSchema, readSlides } from '@/lib/schemas/campaign/show';
import { appendCopies } from '@/lib/server/show/copy-slides';
import {
    refreshShownDeck,
    saveDeckRecord,
} from '@/lib/server/show/deck-operations';
import { loadOwnedDeck, toSlideDeck } from '@/lib/server/show/deck-store';
import { readShowState } from '@/lib/server/show/show-store';
import { withDM } from '@/lib/utils/api/access/as-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { errorResponse } from '@/lib/utils/api/response/api-response';

export function copySlidesHandler(
    req: Request,
    campaignId: string,
    deckId: string
) {
    return withDM(campaignId, 'copy slides', async () => {
        const body = await parseBody(copySlidesSchema, req);

        if (body instanceof NextResponse) return body;

        const target = await loadOwnedDeck(campaignId, deckId);

        if (target instanceof NextResponse) return target;

        const source = await loadOwnedDeck(campaignId, body.fromDeckId);

        if (source instanceof NextResponse)
            return source.status === 403
                ? errorResponse(API_ERRORS.DECK_NOT_FOUND, 404)
                : source;

        const before = readSlides(target.slides);

        const merged = appendCopies(
            before,
            readSlides(source.slides),
            body.slideIds
        );

        if (!merged.ok) return errorResponse(merged.message, 400);

        const row = await saveDeckRecord(
            campaignId,
            deckId,
            target.updatedAt,
            target.title,
            merged.slides
        );

        if (!row) return errorResponse(API_ERRORS.DECK_CONFLICT, 409);

        const saved = toSlideDeck(row);

        after(async () => {
            await refreshShownDeck(
                campaignId,
                await readShowState(campaignId),
                saved,
                before
            );
        });

        return NextResponse.json(saved);
    });
}
