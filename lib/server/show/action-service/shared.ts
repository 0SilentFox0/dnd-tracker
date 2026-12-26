import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { fullRowDigest, stampDigest } from '@/lib/server/assistant/digest';
import type { JsonValue } from '@/lib/server/assistant/types';
import { assertCan } from '@/lib/server/content/access';
import { ContentError } from '@/lib/server/content/errors';
import { readShowState } from '@/lib/server/show/show-store';
import { collectKeysAndStrings } from '@/lib/server/templates/import/remap-ids';
import type { Actor } from '@/lib/utils/api/access/actor';
import { isDmMember } from '@/lib/utils/api/access/is-dm';
import { jsonContent } from '@/lib/utils/common/records/json';

export type ShowInput = {
    deckId?: string;
    body?: Record<string, unknown>;
    explicitRequest?: true;
};

export function safeMedia(value: unknown): JsonValue {
    return JSON.parse(
        JSON.stringify(value, (key, v) => {
            if (
                typeof v !== 'string' ||
                !['url', 'imageUrl', 'nextImageUrl', 'coverUrl'].includes(key)
            )
                return v;

            try {
                const u = new URL(v);

                return u.search || u.hash || u.username || u.password
                    ? null
                    : v;
            } catch {
                return null;
            }
        })
    );
}

export const conflict = () => new ContentError(API_ERRORS.DECK_CONFLICT, 409);

export function requiredDeck<T>(deck: T | undefined): T {
    if (!deck) throw new ContentError(API_ERRORS.DECK_NOT_FOUND, 404);

    return deck;
}

export async function access(actor: Actor, read = false) {
    assertCan(actor, {
        access: 'dm',
        scope: read ? 'show:read' : 'show:write',
    });

    if (
        !isDmMember(
            await prisma.campaignMember.findMany({
                where: { campaignId: actor.campaignId, userId: actor.userId },
                select: { role: true },
            })
        )
    )
        throw new ContentError(API_ERRORS.FORBIDDEN, 403);
}

/** Includes bindings (which deliberately preserve updatedAt), show/audio seq, and refs. */
export async function state(actor: Actor, input: ShowInput) {
    const campaignId = actor.campaignId;

    const [decks, deck, show, scenes, tracks, tracksDigest, battles] =
        await Promise.all([
            stampDigest(prisma, 'SlideDeck', { campaignId }),
            input.deckId
                ? prisma.slideDeck
                      .findFirst({ where: { id: input.deckId, campaignId } })
                      .then((row) => row ?? undefined)
                : undefined,
            readShowState(campaignId),
            prisma.scenarioPage.findMany({
                where: { campaignId },
                select: { id: true, kind: true },
                orderBy: { id: 'asc' },
            }),
            prisma.campaignTrack.findMany({
                where: { campaignId },
                select: { id: true },
                orderBy: { id: 'asc' },
            }),
            fullRowDigest(prisma, 'campaign_tracks', campaignId),
            prisma.battleScene.findMany({
                where: { campaignId },
                select: { id: true, name: true, status: true },
                orderBy: { id: 'asc' },
            }),
        ]);

    if (input.deckId && !deck)
        throw new ContentError(API_ERRORS.DECK_NOT_FOUND, 404);

    return { decks, deck, show, scenes, tracks, tracksDigest, battles };
}

/** What an operation stands on: a deck write on its deck, the show that runs it and the records it names; a show command or a discarded picture on everything. */
export function showBasis(
    operation: string,
    input: ShowInput,
    snapshot: Awaited<ReturnType<typeof state>>
) {
    if (operation !== 'generate' && !operation.startsWith('decks.'))
        return jsonContent(snapshot);

    const names = collectKeysAndStrings(input);

    const named = (row: { id: string }) => names.has(row.id);

    const { decks, deck, show, scenes, tracks, battles } = snapshot;

    return jsonContent({
        decks: decks.filter(
            (row) =>
                named(row) ||
                (!!row.scenarioPageId && names.has(row.scenarioPageId))
        ),
        deck,
        show: deck && show?.deckId === deck.id ? show : null,
        scenes: scenes.filter(named),
        tracks: tracks.filter(named),
        battles: battles.filter(named),
    });
}
