import { conflict, requiredDeck, state } from './shared';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { readSlides } from '@/lib/schemas/campaign/show';
import type {
    ActionExecutionContext,
    ActionResult,
    JsonValue,
} from '@/lib/server/assistant/types';
import { ContentError } from '@/lib/server/content/errors';
import { applyAndWriteShowCommand } from '@/lib/server/show/command-service';
import {
    bindDeckRecord,
    createDeckRecord,
    deleteDeckRecord,
    saveDeckRecord,
} from '@/lib/server/show/deck-operations';
import { listDecks, toSlideDeck } from '@/lib/server/show/deck-store';
import type { Actor } from '@/lib/utils/api/access/actor';
import {
    BATTLE_RATE_LIMITS,
    checkRateLimit,
} from '@/lib/utils/api/request/rate-limit';
import { isHostedOnProjectStorage } from '@/lib/utils/common/image-url';
import { fromJson } from '@/lib/utils/common/records/json';
import { slideImageUrls } from '@/lib/utils/show/deck-files';
import {
    applyShowCommand,
    refreshShowSlide,
} from '@/lib/utils/show/show-command';
import type { ShowCommand, ShowState, Slide } from '@/types/media/show';

export type ShowRun = {
    actor: Actor;
    body: Record<string, unknown>;
    snapshot: Awaited<ReturnType<typeof state>>;
    ctx?: ActionExecutionContext;
    result: (data: unknown) => ActionResult;
    emit: (next: ShowState) => Promise<void>;
    schedulePublish: (next: ShowState) => void;
    scheduleCleanup: (effect: {
        kind: 'media-cleanup';
        key: string;
        payload: JsonValue;
    }) => void;
};

type ShowHandler = (run: ShowRun) => Promise<ActionResult>;

function queueRemoved(run: ShowRun, before: Slide[], remaining: Slide[]) {
    const kept = new Set(slideImageUrls(remaining));

    const urls = slideImageUrls(before).filter((url) => !kept.has(url));

    if (!urls.length) return;

    run.scheduleCleanup({
        kind: 'media-cleanup',
        key: 'show.removed',
        payload: { campaignId: run.actor.campaignId, urls },
    });
}

const validSceneBinding = (snapshot: ShowRun['snapshot'], pageId: unknown) =>
    !pageId ||
    snapshot.scenes.some((p) => p.id === pageId && p.kind === 'scene');

async function saveDeck(run: ShowRun): Promise<ActionResult> {
    const { body, snapshot, ctx } = run;

    const campaignId = run.actor.campaignId;

    const deck = requiredDeck(snapshot.deck);

    const before = readSlides(deck.slides);

    if (deck.updatedAt.toISOString() !== body.expectedUpdatedAt)
        throw conflict();

    const remaining = ctx?.externalResult
        ? fromJson<{ slides: Slide[] }>(ctx.externalResult).slides
        : (body.slides as Slide[]);

    // No copying or provider call under the DB guard.
    if (
        remaining.some(
            (s) =>
                !!s.imageUrl &&
                !before.some((p) => p.imageUrl === s.imageUrl) &&
                !isHostedOnProjectStorage(s.imageUrl)
        )
    )
        throw new ContentError(
            API_ERRORS.ASSISTANT_MEDIA_PREPARE_REQUIRED,
            409
        );

    for (const s of remaining)
        if (s.trackId && !snapshot.tracks.some((t) => t.id === s.trackId))
            throw new ContentError(API_ERRORS.TRACK_NOT_FOUND, 404);

    const savedRow = await saveDeckRecord(
        campaignId,
        deck.id,
        deck.updatedAt,
        String(body.title),
        remaining
    );

    if (!savedRow) throw conflict();

    const saved = toSlideDeck(savedRow);

    const next =
        snapshot.show &&
        refreshShowSlide(snapshot.show, saved, { before, now: Date.now() });

    if (next) await run.emit(next);

    queueRemoved(run, before, remaining);

    return run.result(saved);
}

async function deleteDeck(run: ShowRun): Promise<ActionResult> {
    const { snapshot } = run;

    const deck = requiredDeck(snapshot.deck);

    const before = readSlides(deck.slides);

    await deleteDeckRecord(run.actor.campaignId, deck.id);

    if (snapshot.show?.deckId === deck.id) {
        const ended = applyShowCommand(
            snapshot.show,
            { action: 'end' },
            { now: Date.now(), deck: null, library: [] }
        );

        if (ended.ok) await run.emit(ended.value);
    }

    queueRemoved(run, before, []);

    return run.result({ ok: true });
}

export const SHOW_HANDLERS: Record<string, ShowHandler> = {
    get: async ({ result, snapshot }) => result({ show: snapshot.show }),
    'decks.list': async ({ result, actor }) =>
        result(await listDecks(actor.campaignId)),
    'decks.get': async ({ result, snapshot }) =>
        result(toSlideDeck(requiredDeck(snapshot.deck))),
    generate: async ({ result, ctx }) => {
        if (!ctx?.externalResult)
            throw new ContentError(
                API_ERRORS.ASSISTANT_NO_GENERATION_RESULT,
                409
            );

        return result(ctx.externalResult);
    },
    discard: async ({ result, body, actor, scheduleCleanup }) => {
        scheduleCleanup({
            kind: 'media-cleanup',
            key: 'show.discard',
            payload: { campaignId: actor.campaignId, urls: [String(body.url)] },
        });

        return result({ scheduled: true });
    },
    command: async ({ result, body, actor, snapshot, schedulePublish }) => {
        const rate = await checkRateLimit({
            userId: actor.userId,
            scope: 'show',
            battleId: actor.campaignId,
            ...BATTLE_RATE_LIMITS.show,
        });

        if (!rate.allowed)
            throw new ContentError(API_ERRORS.ASSISTANT_TOO_MANY_REQUESTS, 429);

        const next = await applyAndWriteShowCommand(
            actor.campaignId,
            snapshot.show,
            body as ShowCommand
        );

        if (next !== snapshot.show) schedulePublish(next);

        return result({ show: next });
    },
    'decks.create': async ({ result, body, actor }) =>
        result(
            toSlideDeck(
                await createDeckRecord(actor.campaignId, String(body.title))
            )
        ),
    'decks.scene': async ({ result, body, actor, snapshot }) => {
        const deck = requiredDeck(snapshot.deck);

        if (!validSceneBinding(snapshot, body.scenarioPageId))
            throw new ContentError(API_ERRORS.DECK_SCENE_INVALID, 400);

        return result(
            toSlideDeck(
                await bindDeckRecord(
                    actor.campaignId,
                    deck.id,
                    deck.updatedAt,
                    body.scenarioPageId as string | null
                )
            )
        );
    },
    'decks.save': saveDeck,
    'decks.delete': deleteDeck,
};
