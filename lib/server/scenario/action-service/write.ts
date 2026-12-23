import { refreshPageFacts } from '../index-store';
import {
    contentWrite,
    readContent,
    SUMMARY_SELECT,
    toPage,
} from '../page-store';
import { refreshSummaryFreshness } from '../summary-store';
import { pruneVersions, snapshotIfDue } from '../versions';
import { assertBindingsAvailable } from './bindings';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { SCENARIO_MAX_CONTENT_BYTES } from '@/lib/constants/scenario';
import { prisma } from '@/lib/db';
import { scenarioContentSchema } from '@/lib/schemas/scenario';
import { notifyRevealForContentChange } from '@/lib/server/acquaintances/reveal';
import { assertCan } from '@/lib/server/content/access';
import { ContentError, parseInput } from '@/lib/server/content/errors';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import { markContentDirty } from '@/lib/server/content/write-context';
import type { Actor } from '@/lib/utils/api/actor';
import type { ScenarioContent } from '@/types/scenario';

type Checked = { content: ScenarioContent; stored: ScenarioContent };

/** Everything that needs no campaign lock; the version check in the write covers what changes after it. */
async function checkScenarioContent(
    campaignId: string,
    id: string,
    raw: unknown,
    expectedVersion: number
): Promise<Checked> {
    const content = parseInput(scenarioContentSchema, raw);

    if (Buffer.byteLength(JSON.stringify(content)) > SCENARIO_MAX_CONTENT_BYTES)
        throw new ContentError(API_ERRORS.SCENARIO_TOO_LARGE, 413);

    const page = await prisma.scenarioPage.findFirst({
        where: { id, campaignId },
        select: { version: true, content: true },
    });

    if (!page) throw new ContentError(API_ERRORS.SCENARIO_NOT_FOUND, 404);

    if (page.version !== expectedVersion)
        throw new ContentError(API_ERRORS.SCENARIO_CONFLICT, 409);

    const stored = readContent(page.content);

    await assertBindingsAvailable(campaignId, content, stored);

    return { content, stored };
}

async function writeScenarioContent(
    actor: Actor,
    id: string,
    { content, stored }: Checked,
    expectedVersion: number,
    force: boolean
) {
    // the title and the arc change without a new version
    const page = await prisma.scenarioPage.findFirst({
        where: { id, campaignId: actor.campaignId },
        select: SUMMARY_SELECT,
    });

    if (!page) throw new ContentError(API_ERRORS.SCENARIO_NOT_FOUND, 404);

    if (page.version !== expectedVersion)
        throw new ContentError(API_ERRORS.SCENARIO_CONFLICT, 409);

    if (await snapshotIfDue(prisma, id, actor.userId, { force }))
        await pruneVersions(prisma, id);

    const changed = await prisma.scenarioPage.updateMany({
        where: { id, campaignId: actor.campaignId, version: expectedVersion },
        data: {
            ...contentWrite(page.title, content),
            version: { increment: 1 },
        },
    });

    if (!changed.count)
        throw new ContentError(API_ERRORS.SCENARIO_CONFLICT, 409);

    await markIfCompendiumBound(actor.campaignId, [id]);
    await notifyRevealForContentChange(actor.campaignId, id, stored, content);
    await refreshPageFacts(id, actor.campaignId, expectedVersion + 1, content);
    await refreshSummaryFreshness(id, expectedVersion + 1, {
        title: page.title,
        kind: page.kind,
        arc: page.arc,
        content,
    });

    return toPage({
        ...page,
        content,
        version: expectedVersion + 1,
        updatedAt: new Date(),
    });
}

export async function markIfCompendiumBound(
    campaignId: string,
    pageIds: string[]
) {
    if (
        await prisma.compendiumEntry.count({
            where: {
                campaignId,
                kind: 'scenarioPages',
                localId: { in: pageIds },
            },
        })
    )
        markContentDirty();
}

export async function saveScenarioContent(
    actor: Actor,
    id: string,
    raw: unknown,
    expectedVersion: number,
    force = true
) {
    assertCan(actor, { access: 'dm', scope: 'scenario:write' });

    const checked = await checkScenarioContent(
        actor.campaignId,
        id,
        raw,
        expectedVersion
    );

    return withCampaignRuntimeWrite(actor.campaignId, () =>
        writeScenarioContent(actor, id, checked, expectedVersion, force)
    );
}
