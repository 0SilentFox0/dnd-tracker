import type { Row } from './store';
import type { ApplyFailure, Tx } from './types';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    DECK_TITLE_MAX,
    MAX_SLIDES_PER_DECK,
} from '@/lib/constants/media/show';
import { type Locale } from '@/lib/i18n/config';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { slidesSchema } from '@/lib/schemas/campaign/show';
import { assertDeckRoom } from '@/lib/server/show/deck-room';
import { toSlideDeck } from '@/lib/server/show/deck-store';
import { toInputJson } from '@/lib/utils/common/records/json';
import type { AddSlideAiOp } from '@/types/ai';
import type { SlideDeck } from '@/types/media/show';

export async function applySlideOps(
    tx: Tx,
    campaignId: string,
    { pageId }: Pick<Row, 'pageId'>,
    ops: AddSlideAiOp[],
    locale: Locale
): Promise<{ ok: true; deck: SlideDeck } | ApplyFailure> {
    const added = slidesSchema.safeParse(ops.map((o) => o.slide));

    if (!added.success)
        return {
            ok: false,
            status: 400,
            error: API_ERRORS.AI_PROPOSAL_INVALID,
        };

    let deck = null;

    const deckId = ops[0].deckId;

    if (deckId) {
        deck = await tx.slideDeck.findFirst({
            where: { id: deckId, campaignId },
        });

        if (!deck)
            return {
                ok: false,
                status: 409,
                error: API_ERRORS.AI_PROPOSAL_STALE_DECK,
                closes: 'stale',
            };
    } else {
        const page = await tx.scenarioPage.findFirst({
            where: { id: pageId, campaignId },
            select: { title: true },
        });

        if (!page)
            return {
                ok: false,
                status: 404,
                error: API_ERRORS.SCENARIO_NOT_FOUND,
            };

        const { sortOrder } = await assertDeckRoom(tx, campaignId);

        deck = await tx.slideDeck.create({
            data: {
                campaignId,
                title:
                    page.title.slice(0, DECK_TITLE_MAX) ||
                    (await getTranslator(locale, 'scenario'))(
                        'pageKinds.scene'
                    ),
                scenarioPageId: pageId,
                sortOrder,
            },
        });
    }

    const stored = slidesSchema.safeParse(deck.slides);

    if (!stored.success)
        return { ok: false, status: 409, error: API_ERRORS.DECK_CORRUPT };

    const merged = [...stored.data, ...added.data];

    if (merged.length > MAX_SLIDES_PER_DECK)
        return { ok: false, status: 409, error: API_ERRORS.DECK_SLIDES_LIMIT };

    // A repeated id or too many bytes make the whole deck read as empty
    if (!slidesSchema.safeParse(merged).success)
        return {
            ok: false,
            status: 400,
            error: API_ERRORS.AI_PROPOSAL_INVALID,
        };

    const { count } = await tx.slideDeck.updateMany({
        where: { id: deck.id, updatedAt: deck.updatedAt },
        data: { slides: toInputJson(merged) },
    });

    if (count === 0)
        return { ok: false, status: 409, error: API_ERRORS.DECK_CONFLICT };

    return {
        ok: true,
        deck: toSlideDeck(
            await tx.slideDeck.findUniqueOrThrow({ where: { id: deck.id } })
        ),
    };
}
