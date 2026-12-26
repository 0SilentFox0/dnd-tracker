import type { SlideDeck as DeckRow } from '@prisma/client';

import 'server-only';
import { API_ERRORS, type ErrorParams } from '@/lib/constants/api-errors';
import { SCENE_SLIDES_BUCKET } from '@/lib/constants/media/show';
import { YEAR_CACHE_SECONDS } from '@/lib/constants/platform/storage';
import { prisma } from '@/lib/db';
import { readSlides } from '@/lib/schemas/campaign/show';
import { createAdminClient } from '@/lib/supabase/admin';
import { resolveImageForPersistence } from '@/lib/supabase/storage/image-storage';
import {
    ensureSlidesBucket,
    removeSlideFiles,
} from '@/lib/supabase/storage/scene-slide-storage';
import { loadOwned } from '@/lib/utils/api/access/load-owned';
import { isHostedOnProjectStorage } from '@/lib/utils/common/image-url';
import { mapSlideUrls, slideImageUrls } from '@/lib/utils/show/deck-files';
import type { ShowDeck } from '@/lib/utils/show/show-command';
import type { Result } from '@/types/common';
import type { Slide, SlideDeck, SlideDeckSummary } from '@/types/media/show';

export function toSlideDeck(row: DeckRow): SlideDeck {
    return {
        id: row.id,
        title: row.title,
        scenarioPageId: row.scenarioPageId,
        slides: readSlides(row.slides),
        updatedAt: row.updatedAt.toISOString(),
    };
}

type DeckSummaryRow = Omit<SlideDeckSummary, 'updatedAt'> & { updatedAt: Date };

/** The slides stay in the database: a deck holds up to 3 MB of them. */
export async function listDecks(
    campaignId: string
): Promise<SlideDeckSummary[]> {
    const rows = await prisma.$queryRaw<DeckSummaryRow[]>`
        SELECT id, title, "scenarioPageId", "updatedAt",
            CASE jsonb_typeof(slides) WHEN 'array' THEN jsonb_array_length(slides) ELSE 0 END AS "slideCount",
            jsonb_path_query_first(slides, '$[*].imageUrl ? (@ != "")') #>> '{}' AS "coverUrl"
        FROM slide_decks
        WHERE "campaignId" = ${campaignId}
        ORDER BY "sortOrder", "createdAt"`;

    return rows.map((row) => ({
        ...row,
        updatedAt: row.updatedAt.toISOString(),
    }));
}

export async function getDeck(
    campaignId: string,
    deckId: string
): Promise<SlideDeck | null> {
    const row = await prisma.slideDeck.findFirst({
        where: { id: deckId, campaignId },
    });

    return row ? toSlideDeck(row) : null;
}

export async function loadShowDeck(
    campaignId: string,
    deckId: string
): Promise<ShowDeck | null> {
    const row = await prisma.slideDeck.findFirst({
        where: { id: deckId, campaignId },
        select: { id: true, title: true, slides: true },
    });

    return row
        ? { id: row.id, title: row.title, slides: readSlides(row.slides) }
        : null;
}

/** Images of the campaign other decks: a shared link must not be erased along with one deck. */
export async function urlsUsedElsewhere(
    campaignId: string,
    exceptDeckId: string
): Promise<Set<string>> {
    const rows = await prisma.slideDeck.findMany({
        where: { campaignId, id: { not: exceptDeckId } },
        select: { slides: true },
    });

    return new Set(rows.flatMap((r) => slideImageUrls(readSlides(r.slides))));
}

export async function persistSlideImages(
    campaignId: string,
    slides: Slide[],
    previous: Slide[]
): Promise<
    Result<Slide[]> | { ok: false; message: string; params?: ErrorParams }
> {
    const known = new Set(slideImageUrls(previous));

    const foreign = [...new Set(slideImageUrls(slides))].filter(
        (url) => !known.has(url) && !isHostedOnProjectStorage(url)
    );

    if (foreign.length === 0) return { ok: true, value: slides };

    const ensured = await ensureSlidesBucket(createAdminClient());

    if (!ensured.ok) return ensured;

    const mirrored = new Map<string, string>();

    for (const url of foreign) {
        const stored = await resolveImageForPersistence(url, {
            bucket: SCENE_SLIDES_BUCKET,
            campaignId,
            cacheControl: YEAR_CACHE_SECONDS,
        });

        if (!stored.ok) {
            if (mirrored.size > 0)
                await removeSlideFiles(campaignId, [...mirrored.values()]);

            return {
                ok: false,
                message: API_ERRORS.SLIDE_IMAGE_FAILED,
                params: {
                    index:
                        slides.findIndex((s) =>
                            slideImageUrls([s]).includes(url)
                        ) + 1,
                    detail: stored.message,
                    ...stored.params,
                },
            };
        }

        if (stored.value) mirrored.set(url, stored.value);
    }

    return {
        ok: true,
        value: slides.map((s) => mapSlideUrls(s, (u) => mirrored.get(u) ?? u)),
    };
}

export const loadOwnedDeck = (campaignId: string, deckId: string) =>
    loadOwned(
        prisma.slideDeck.findUnique({ where: { id: deckId } }),
        campaignId,
        API_ERRORS.DECK_NOT_FOUND
    );
