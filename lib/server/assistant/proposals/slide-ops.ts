
import { settle, type Settled } from './settle';
import { Row } from './store';
import type { ApplyResult, Tx } from './types';

import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    DECK_TITLE_MAX,
    MAX_SLIDES_PER_DECK,
} from '@/lib/constants/show';
import { type Locale } from '@/lib/i18n/config';
import { getTranslator } from '@/lib/i18n/translator';
import { slidesSchema } from '@/lib/schemas/show';
import { getCampaignPlan } from '@/lib/server/billing/entitlements';
import { toSlideDeck } from '@/lib/server/show/deck-store';
import { limitsOf } from '@/lib/utils/billing/plan';
import { toInputJson } from '@/lib/utils/common/json';
import type { AddSlideAiOp } from '@/types/ai';

export async function applySlideOps(
    tx: Tx,
    campaignId: string,
    proposal: Pick<Row, 'id' | 'pageId'>,
    ops: AddSlideAiOp[],
    locale: Locale
): Promise<ApplyResult | Settled> {
    const stale = () =>
        settle(
            tx,
            proposal.id,
            'stale',
            409,
            API_ERRORS.AI_PROPOSAL_STALE_DECK
        );

    const slides = ops.map((o) => o.slide);

    let deck = null;

    const deckId = ops[0].deckId;

    if (deckId) {
        deck = await tx.slideDeck.findFirst({
            where: { id: deckId, campaignId },
        });

        if (!deck) return stale();
    } else {
        const page = await tx.scenarioPage.findFirst({
            where: { id: proposal.pageId, campaignId },
            select: { title: true },
        });

        if (!page)
            return {
                ok: false,
                status: 404,
                error: API_ERRORS.SCENARIO_NOT_FOUND,
            };

        const existing = await tx.slideDeck.aggregate({
            where: { campaignId },
            _count: true,
            _max: { sortOrder: true },
        });

        if (
            existing._count >=
            limitsOf(await getCampaignPlan(campaignId)).decks
        )
            return { ok: false, status: 403, error: API_ERRORS.PLAN_LIMIT };

        deck = await tx.slideDeck.create({
            data: {
                campaignId,
                title:
                    page.title.slice(0, DECK_TITLE_MAX) ||
                    (await getTranslator(locale, 'scenario'))(
                        'pageKinds.scene'
                    ),
                scenarioPageId: proposal.pageId,
                sortOrder: (existing._max.sortOrder ?? -1) + 1,
            },
        });
    }

    const stored = slidesSchema.safeParse(deck.slides);

    if (!stored.success)
        return { ok: false, status: 409, error: API_ERRORS.DECK_CORRUPT };

    const merged = [...stored.data, ...slides];

    if (merged.length > MAX_SLIDES_PER_DECK)
        return { ok: false, status: 409, error: API_ERRORS.DECK_SLIDES_LIMIT };

    const { count } = await tx.slideDeck.updateMany({
        where: { id: deck.id, updatedAt: deck.updatedAt },
        data: { slides: toInputJson(merged) },
    });

    if (count === 0)
        return { ok: false, status: 409, error: API_ERRORS.DECK_CONFLICT };

    await tx.aiProposal.update({
        where: { id: proposal.id },
        data: { status: 'applied' },
    });

    return {
        ok: true,
        deck: toSlideDeck(
            await tx.slideDeck.findUniqueOrThrow({ where: { id: deck.id } })
        ),
    };
}
