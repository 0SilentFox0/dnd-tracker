import { OWNED_WITH_CONTENT_SELECT } from '../page-store';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/config';
import { stampDigest } from '@/lib/server/assistant/digest';
import { actionResult } from '@/lib/server/assistant/json';
import { resultLabel } from '@/lib/server/assistant/result-labels';
import type { ActionResult } from '@/lib/server/assistant/types';
import { ContentError } from '@/lib/server/content/errors';
import type { Actor } from '@/lib/utils/api/actor';
import { requestDigest } from '@/lib/utils/battle/store/stable-json';

export const scenarioFingerprint = requestDigest;

export const scenarioResult = (
    data: unknown,
    id = 'all',
    locale: Locale = DEFAULT_LOCALE
): ActionResult =>
    actionResult('scenario', resultLabel(locale, 'scenario'))(data, id);
export async function scenarioState(actor: Actor, id?: string) {
    const where = { campaignId: actor.campaignId };

    const page = id
        ? await prisma.scenarioPage.findFirst({
              where: { id, ...where },
              select: OWNED_WITH_CONTENT_SELECT,
          })
        : undefined;

    if (id && !page) throw new ContentError(API_ERRORS.SCENARIO_NOT_FOUND, 404);

    // Bindings and metadata are dependencies even when page.version did not change.
    const [pages, decks, battles, characters] = await Promise.all([
        stampDigest(prisma, 'ScenarioPage', where, { version: true }),
        stampDigest(prisma, 'SlideDeck', where),
        prisma.battleScene.findMany({
            where,
            select: { id: true },
            orderBy: { id: 'asc' },
        }),
        prisma.character.findMany({
            where,
            select: { id: true },
            orderBy: { id: 'asc' },
        }),
    ]);

    return { page, pages, decks, battles, characters };
}
