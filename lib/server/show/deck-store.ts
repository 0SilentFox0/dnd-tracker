import type { SlideDeck as DeckRow } from '@prisma/client';

import 'server-only';
import { API_ERRORS, type ErrorParams } from '@/lib/constants/api-errors';
import { SCENE_SLIDES_BUCKET } from '@/lib/constants/show';
import { YEAR_CACHE_SECONDS } from '@/lib/constants/storage';
import { prisma } from '@/lib/db';
import { readSlides } from '@/lib/schemas/show';
import { createAdminClient } from '@/lib/supabase/admin';
import { resolveImageForPersistence } from '@/lib/supabase/image-storage';
import { ensureSlidesBucket } from '@/lib/supabase/scene-slide-storage';
import { loadOwned } from '@/lib/utils/api/load-owned';
import { isHostedOnProjectStorage } from '@/lib/utils/common/image-url';
import { slideImageUrls } from '@/lib/utils/show/deck-files';
import type { ShowDeck } from '@/lib/utils/show/show-command';
import type { Result } from '@/types/common';
import type { Slide, SlideDeck, SlideDeckSummary } from '@/types/show';

const DECK_ORDER = [
    { sortOrder: 'asc' as const },
    { createdAt: 'asc' as const },
];

export function toSlideDeck(row: DeckRow): SlideDeck {
    return {
        id: row.id,
        title: row.title,
        scenarioPageId: row.scenarioPageId,
        slides: readSlides(row.slides),
        updatedAt: row.updatedAt.toISOString(),
    };
}

function toDeckSummary(row: DeckRow): SlideDeckSummary {
    const slides = readSlides(row.slides);

    return {
        id: row.id,
        title: row.title,
        scenarioPageId: row.scenarioPageId,
        slideCount: slides.length,
        coverUrl: slides.find((s) => s.imageUrl)?.imageUrl ?? null,
        updatedAt: row.updatedAt.toISOString(),
    };
}

export async function listDecks(
    campaignId: string
): Promise<SlideDeckSummary[]> {
    return (
        await prisma.slideDeck.findMany({
            where: { campaignId },
            orderBy: DECK_ORDER,
        })
    ).map(toDeckSummary);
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

    const foreign = slides.filter(
        (s): s is Slide & { imageUrl: string } =>
            !!s.imageUrl &&
            !known.has(s.imageUrl) &&
            !isHostedOnProjectStorage(s.imageUrl)
    );

    if (foreign.length === 0) return { ok: true, value: slides };

    const ensured = await ensureSlidesBucket(createAdminClient());

    if (!ensured.ok) return ensured;

    const mirrored = new Map<string, string>();

    for (const slide of foreign) {
        if (mirrored.has(slide.imageUrl)) continue;

        const stored = await resolveImageForPersistence(slide.imageUrl, {
            bucket: SCENE_SLIDES_BUCKET,
            campaignId,
            cacheControl: YEAR_CACHE_SECONDS,
        });

        if (!stored.ok)
            return {
                ok: false,
                message: API_ERRORS.SLIDE_IMAGE_FAILED,
                params: {
                    index: slides.indexOf(slide) + 1,
                    detail: stored.message,
                    ...stored.params,
                },
            };

        if (stored.value) mirrored.set(slide.imageUrl, stored.value);
    }

    return {
        ok: true,
        value: slides.map((s) => ({
            ...s,
            ...(s.imageUrl && {
                imageUrl: mirrored.get(s.imageUrl) ?? s.imageUrl,
            }),
        })),
    };
}

export const loadOwnedDeck = (campaignId: string, deckId: string) =>
    loadOwned(
        prisma.slideDeck.findUnique({ where: { id: deckId } }),
        campaignId,
        API_ERRORS.DECK_NOT_FOUND
    );
