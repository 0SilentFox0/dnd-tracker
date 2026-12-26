import { SHOW_HANDLERS, ShowRun } from './handlers';
import {
    access,
    requiredDeck,
    safeMedia,
    showBasis,
    ShowInput,
    state,
} from './shared';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/config';
import { resultLabel } from '@/lib/server/assistant/result-labels';
import type {
    ActionExecutionContext,
    ActionResult,
    JsonValue,
} from '@/lib/server/assistant/types';
import { assertFingerprint } from '@/lib/server/common/action-service';
import { ContentError } from '@/lib/server/content/errors';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import { afterContentCommit } from '@/lib/server/content/write-context';
import { publishShow, writeShowState } from '@/lib/server/show/show-store';
import type { Actor } from '@/lib/utils/api/access/actor';
import { ownHandler } from '@/lib/utils/common/own-handler';
import { jsonContent } from '@/lib/utils/common/records/json';
import type { ShowState } from '@/types/media/show';

/** Shared native/actor writer. Media has already been prepared outside the transaction. */
export async function runShowOperation(
    actor: Actor,
    operation: string,
    input: ShowInput,
    expected?: JsonValue,
    ctx?: ActionExecutionContext,
    locale: Locale = ctx?.caller.locale ?? DEFAULT_LOCALE
): Promise<ActionResult> {
    const read = ['get', 'decks.list', 'decks.get'].includes(operation);

    const run = async (): Promise<ActionResult> => {
        await access(actor, read);

        const snapshot = await state(actor, input);

        assertFingerprint(
            showBasis(operation, input, snapshot),
            expected
                ? ((expected as { fingerprint?: string }).fingerprint ?? '\0')
                : undefined,
            API_ERRORS.DECK_CONFLICT
        );

        const campaignId = actor.campaignId;

        const affected = [
            {
                domain: 'show',
                id: input.deckId ?? campaignId,
                name: snapshot.deck?.title ?? resultLabel(locale, 'show'),
            },
        ];

        const schedulePublish = (next: ShowState) => {
            if (ctx)
                ctx.afterCommit({
                    kind: 'publish',
                    key: 'show',
                    payload: jsonContent({ campaignId, show: next }),
                });
            else afterContentCommit(() => publishShow(campaignId, next));
        };

        const showRun: ShowRun = {
            actor,
            snapshot,
            ctx,
            schedulePublish,
            body: input.body ?? {},
            result: (data) => ({
                data: safeMedia(data),
                affected,
                warnings: [],
            }),
            scheduleCleanup: (effect) => {
                if (ctx) ctx.afterCommit(effect);
                else
                    afterContentCommit(async () =>
                        (await import('../media-effects')).runShowMediaCleanup(
                            effect.payload
                        )
                    );
            },
            emit: async (next) => {
                if (!(await writeShowState(campaignId, snapshot.show, next)))
                    throw new ContentError(API_ERRORS.SHOW_CONFLICT, 409);

                schedulePublish(next);
            },
        };

        const handler = ownHandler(SHOW_HANDLERS, operation);

        if (!handler) {
            requiredDeck(snapshot.deck);

            throw new ContentError(
                API_ERRORS.ASSISTANT_UNKNOWN_SHOW_ACTION,
                400
            );
        }

        return handler(showRun);
    };

    return read ? run() : withCampaignRuntimeWrite(actor.campaignId, run);
}
