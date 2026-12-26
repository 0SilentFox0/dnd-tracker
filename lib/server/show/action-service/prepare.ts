import {
    access,
    conflict,
    safeMedia,
    showBasis,
    ShowInput,
    state,
} from './shared';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { isKnownImageModel } from '@/lib/constants/platform/ai';
import { getTranslator } from '@/lib/i18n/translate/translator';
import { readSlides } from '@/lib/schemas/campaign/show';
import type {
    AssistantCaller,
    PreparedPreview,
} from '@/lib/server/assistant/types';
import { ContentError } from '@/lib/server/content/errors';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import { toSlideDeck } from '@/lib/server/show/deck-store';
import { externalLinks } from '@/lib/utils/ai/external-links';
import { requestDigest } from '@/lib/utils/battle/store/stable-json';
import { jsonContent } from '@/lib/utils/common/records/json';
import type { Slide } from '@/types/media/show';

export async function prepareShowAction(
    caller: AssistantCaller,
    operation: string,
    input: ShowInput
): Promise<PreparedPreview> {
    return withCampaignRuntimeWrite(caller.actor.campaignId, async () => {
        await access(caller.actor);

        const snapshot = await state(caller.actor, input);

        const t = await getTranslator(caller.locale, 'assistant');

        const body = input.body ?? {};

        if (
            operation === 'decks.save' &&
            snapshot.deck?.updatedAt.toISOString() !== body.expectedUpdatedAt
        )
            throw conflict();

        if (
            operation === 'decks.scene' &&
            body.scenarioPageId &&
            !snapshot.scenes.some(
                (p) => p.id === body.scenarioPageId && p.kind === 'scene'
            )
        )
            throw new ContentError(API_ERRORS.DECK_SCENE_INVALID, 400);

        if (
            operation === 'generate' &&
            (!input.explicitRequest ||
                !isKnownImageModel(
                    body.provider as Parameters<typeof isKnownImageModel>[0],
                    String(body.model)
                ))
        )
            throw new ContentError(
                API_ERRORS.ASSISTANT_IMAGE_EXPLICIT_REQUEST,
                400
            );

        if (operation === 'decks.save')
            for (const slide of body.slides as Slide[]) {
                if (
                    slide.trackId &&
                    !snapshot.tracks.some((t) => t.id === slide.trackId)
                )
                    throw new ContentError(API_ERRORS.TRACK_NOT_FOUND, 404);
            }

        const target = {
            domain: 'show',
            id: input.deckId ?? caller.actor.campaignId,
            name: snapshot.deck?.title ?? t('results.show'),
        };

        const removed =
            operation === 'decks.save' &&
            readSlides(snapshot.deck?.slides).some((old) => {
                const next = (body.slides as Slide[]).find(
                    (s) => s.id === old.id
                );

                return (
                    !next ||
                    old.imageUrl !== next.imageUrl ||
                    (['title', 'caption', 'text', 'trackId'] as const).some(
                        (k) => old[k] && !next[k]
                    )
                );
            });

        return {
            summary: t('summary.show', { operation }),
            targets: [target],
            changes: [
                {
                    target,
                    path: operation,
                    before:
                        operation === 'decks.save'
                            ? safeMedia(
                                  snapshot.deck && toSlideDeck(snapshot.deck)
                              )
                            : null,
                    after: jsonContent(input),
                },
            ],
            warnings: [],
            effects: [
                {
                    kind:
                        operation === 'generate'
                            ? 'paid'
                            : operation === 'decks.delete' ||
                                operation === 'discard' ||
                                removed
                              ? 'delete'
                              : 'update',
                    targets: [target],
                    description: operation,
                },
            ],
            preconditions: {
                fingerprint: requestDigest(
                    showBasis(operation, input, snapshot)
                ),
            },
            // the preview hides addresses with a query
            savedLinks: [...externalLinks(snapshot.deck?.slides)],
        };
    });
}
