import { markIfCompendiumBound } from './action-service/write';
import { SUMMARY_SELECT, toSummary } from './page-store';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { assertCan } from '@/lib/server/content/access';
import { ContentError } from '@/lib/server/content/errors';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import type { Actor } from '@/lib/utils/api/access/actor';
import type { ScenarioPageSummary } from '@/types/campaign/scenario';

/** The places the pages hold now, ascending and without repeats. */
function placesOf(pages: { sortOrder: number }[]): number[] {
    const places: number[] = [];

    for (const place of pages.map((p) => p.sortOrder).sort((a, b) => a - b))
        places.push(Math.max(place, (places.at(-1) ?? -Infinity) + 1));

    return places;
}

/** Puts the pages in the order of `ids` on the places they already hold; returns the moved ones. */
export async function reorderScenarioPages(
    actor: Actor,
    ids: string[]
): Promise<ScenarioPageSummary[]> {
    assertCan(actor, { access: 'dm', scope: 'scenario:write' });

    return withCampaignRuntimeWrite(actor.campaignId, async () => {
        const pages = await prisma.scenarioPage.findMany({
            where: { campaignId: actor.campaignId, id: { in: ids } },
            select: { id: true, sortOrder: true },
        });

        if (pages.length !== ids.length)
            throw new ContentError(API_ERRORS.SCENARIO_NOT_FOUND, 404);

        const current = new Map(pages.map((p) => [p.id, p.sortOrder]));

        const places = placesOf(pages);

        const moved: ScenarioPageSummary[] = [];

        for (const [at, id] of ids.entries())
            if (current.get(id) !== places[at])
                moved.push(
                    toSummary(
                        await prisma.scenarioPage.update({
                            where: { id },
                            data: { sortOrder: places[at] },
                            select: SUMMARY_SELECT,
                        })
                    )
                );

        if (moved.length)
            await markIfCompendiumBound(
                actor.campaignId,
                moved.map((p) => p.id)
            );

        return moved;
    });
}
