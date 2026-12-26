import { OWNED_WITH_CONTENT_SELECT, toPage } from '../page-store';
import {
    createPage,
    PAGE_HANDLERS,
    READ_HANDLERS,
    saveContent,
    ScenarioRun,
} from './handlers';
import { scenarioResult, scenarioState } from './state';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { SCENARIO_MAX_VERSIONS } from '@/lib/constants/campaign/scenario';
import { prisma } from '@/lib/db';
import { type Locale } from '@/lib/i18n/config';
import type { ActionResult } from '@/lib/server/assistant/types';
import { assertFingerprint } from '@/lib/server/common/action-service';
import { assertCan } from '@/lib/server/content/access';
import { ContentError } from '@/lib/server/content/errors';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import type { Actor } from '@/lib/utils/api/access/actor';
import { localeOrRequest } from '@/lib/utils/api/response/translate-error';
import { ownHandler } from '@/lib/utils/common/own-handler';

const READ_OPERATIONS = new Set([
    ...Object.keys(READ_HANDLERS),
    'get',
    'versions',
]);

export async function runScenarioOperation(
    actor: Actor,
    operation: string,
    input: Record<string, unknown>,
    expected?: string,
    explicitLocale?: Locale
): Promise<ActionResult> {
    const locale = await localeOrRequest(explicitLocale);

    const result = (data: unknown, id?: string) =>
        scenarioResult(data, id, locale);

    assertCan(actor, {
        access: 'dm',
        scope: READ_OPERATIONS.has(operation)
            ? 'scenario:read'
            : 'scenario:write',
    });

    const id = input.id as string | undefined;

    const read = ownHandler(READ_HANDLERS, operation);

    if (read) return result(await read(actor, input));

    return withCampaignRuntimeWrite(actor.campaignId, async () => {
        const state = expected
            ? await scenarioState(actor, id, input)
            : {
                  page: id
                      ? await prisma.scenarioPage.findFirst({
                            where: { id, campaignId: actor.campaignId },
                            select: OWNED_WITH_CONTENT_SELECT,
                        })
                      : undefined,
              };

        assertFingerprint(state, expected, API_ERRORS.SCENARIO_CONFLICT);

        const page = state.page;

        if (operation === 'get') {
            if (!page)
                throw new ContentError(API_ERRORS.SCENARIO_NOT_FOUND, 404);

            return result(toPage(page), id);
        }

        if (operation === 'versions') {
            if (!page)
                throw new ContentError(API_ERRORS.SCENARIO_NOT_FOUND, 404);

            return result(
                await prisma.scenarioPageVersion.findMany({
                    where: { pageId: page.id },
                    select: { id: true, createdAt: true, createdBy: true },
                    orderBy: { createdAt: 'desc' },
                    take: SCENARIO_MAX_VERSIONS,
                }),
                id
            );
        }

        if (operation === 'create')
            return createPage({ actor, input, locale, result });

        if (!page) throw new ContentError(API_ERRORS.SCENARIO_NOT_FOUND, 404);

        const run: ScenarioRun = { actor, input, locale, id, page, result };

        const pageHandler = ownHandler(PAGE_HANDLERS, operation);

        return pageHandler ? pageHandler(run) : saveContent(run, operation);
    });
}
