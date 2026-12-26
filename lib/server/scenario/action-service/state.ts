import { OWNED_WITH_CONTENT_SELECT } from '../page-store';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/config';
import { stampDigest } from '@/lib/server/assistant/digest';
import { actionResult } from '@/lib/server/assistant/json';
import { resultLabel } from '@/lib/server/assistant/result-labels';
import type { ActionResult } from '@/lib/server/assistant/types';
import { ContentError } from '@/lib/server/content/errors';
import { collectKeysAndStrings } from '@/lib/server/templates/import/remap-ids';
import type { Actor } from '@/lib/utils/api/access/actor';
import { requestDigest } from '@/lib/utils/battle/store/stable-json';

export const scenarioFingerprint = requestDigest;

const ID_SHAPE = /^[\w-]{1,64}$/;

export const scenarioResult = (
    data: unknown,
    id = 'all',
    locale: Locale = DEFAULT_LOCALE
): ActionResult =>
    actionResult('scenario', resultLabel(locale, 'scenario'))(data, id);
/** What a change of the page stands on: the page, the decks bound to it, and the decks, battles and heroes that `input` names. */
export async function scenarioState(
    actor: Actor,
    id: string | undefined,
    input: unknown
) {
    const where = { campaignId: actor.campaignId };

    // the text of a whole page is among the strings; only an id may enter the query
    const named = {
        in: [...collectKeysAndStrings(input)].filter((s) =>
            ID_SHAPE.test(s)
        ),
    };

    const page = id
        ? await prisma.scenarioPage.findFirst({
              where: { id, ...where },
              select: OWNED_WITH_CONTENT_SELECT,
          })
        : undefined;

    if (id && !page) throw new ContentError(API_ERRORS.SCENARIO_NOT_FOUND, 404);

    // Bindings and metadata are dependencies even when page.version did not change.
    const [stamp, decks, battles, characters] = await Promise.all([
        id
            ? stampDigest(
                  prisma,
                  'ScenarioPage',
                  { ...where, id },
                  { version: true }
              )
            : [],
        stampDigest(prisma, 'SlideDeck', {
            ...where,
            OR: [{ id: named }, ...(id ? [{ scenarioPageId: id }] : [])],
        }),
        prisma.battleScene.findMany({
            where: { ...where, id: named },
            select: { id: true },
            orderBy: { id: 'asc' },
        }),
        prisma.character.findMany({
            where: { ...where, id: named },
            select: { id: true },
            orderBy: { id: 'asc' },
        }),
    ]);

    return { page, stamp, decks, battles, characters };
}
