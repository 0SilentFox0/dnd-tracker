import { refreshPageFacts } from '../index-store';
import {
    contentWrite,
    OWNED_WITH_CONTENT_SELECT,
    readContent,
    readContentStrict,
    toPage,
} from '../page-store';
import { refreshSummaryFreshness } from '../summary-store';
import { pruneVersions, snapshotIfDue } from '../versions';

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

async function validateBindings(actor: Actor, content: ScenarioContent) {
    for (const section of content.sections) {
        if (section.reveal?.mode === 'afterSection') {
            const page = await prisma.scenarioPage.findFirst({
                where: {
                    campaignId: actor.campaignId,
                    id: section.reveal.pageId,
                },
                select: { content: true },
            });

            if (
                !page ||
                !readContentStrict(page.content).sections.some(
                    (s) =>
                        s.id ===
                        (section.reveal as { sectionId: string }).sectionId
                )
            )
                throw new ContentError(
                    API_ERRORS.ASSISTANT_OPEN_SECTION_UNAVAILABLE,
                    422
                );
        }

        for (const row of section.rows) {
            if (
                row.battleId &&
                !(await prisma.battleScene.findFirst({
                    where: { id: row.battleId, campaignId: actor.campaignId },
                    select: { id: true },
                }))
            )
                throw new ContentError(API_ERRORS.BATTLE_UNAVAILABLE, 422);

            if (row.slide) {
                const { slideId } = row.slide;

                const deck = await prisma.slideDeck.findFirst({
                    where: {
                        id: row.slide.deckId,
                        campaignId: actor.campaignId,
                    },
                    select: { slides: true },
                });

                if (
                    !deck ||
                    !Array.isArray(deck.slides) ||
                    !deck.slides.some(
                        (s) =>
                            s &&
                            typeof s === 'object' &&
                            'id' in s &&
                            s.id === slideId
                    )
                )
                    throw new ContentError(
                        API_ERRORS.SCENARIO_SLIDE_UNAVAILABLE,
                        422
                    );
            }
        }
    }
}

async function writeScenarioContent(
    actor: Actor,
    id: string,
    raw: unknown,
    expectedVersion: number,
    force = true
) {
    const content = parseInput(scenarioContentSchema, raw);

    if (Buffer.byteLength(JSON.stringify(content)) > SCENARIO_MAX_CONTENT_BYTES)
        throw new ContentError(API_ERRORS.SCENARIO_TOO_LARGE, 413);

    const page = await prisma.scenarioPage.findFirst({
        where: { id, campaignId: actor.campaignId },
        select: OWNED_WITH_CONTENT_SELECT,
    });

    if (!page) throw new ContentError(API_ERRORS.SCENARIO_NOT_FOUND, 404);

    if (page.version !== expectedVersion)
        throw new ContentError(API_ERRORS.SCENARIO_CONFLICT, 409);

    await validateBindings(actor, content);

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
    await notifyRevealForContentChange(
        actor.campaignId,
        id,
        readContent(page.content),
        content
    );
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

    return withCampaignRuntimeWrite(actor.campaignId, () =>
        writeScenarioContent(actor, id, raw, expectedVersion, force)
    );
}
