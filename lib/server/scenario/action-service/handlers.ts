import { characterInCampaign } from '../loaders';
import { searchScenarioMentions } from '../mentions';
import {
    contentWrite,
    listPages,
    readContentStrict,
    SUMMARY_SELECT,
    toSummary,
} from '../page-store';
import { searchScenarioPages } from '../search';
import { transformScenarioContent } from './content';
import { scenarioState } from './state';
import { markIfCompendiumBound, saveScenarioContent } from './write';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { type Locale } from '@/lib/i18n/config';
import { getTranslator } from '@/lib/i18n/translator';
import {
    createScenarioPageSchema,
    updateScenarioMetaSchema,
} from '@/lib/schemas/scenario';
import {
    discardSlideFiles,
    pendingSlideUrls,
} from '@/lib/server/assistant/proposal-media';
import type { ActionResult } from '@/lib/server/assistant/types';
import { ContentError, parseInput } from '@/lib/server/content/errors';
import { afterContentCommit } from '@/lib/server/content/write-context';
import type { Actor } from '@/lib/utils/api/actor';
import { buildDefaultLegend } from '@/lib/utils/scenario/default-legend';
import { newSection } from '@/lib/utils/scenario/structure';
import type { ScenarioContent } from '@/types/scenario';

export type ScenarioRun = {
    actor: Actor;
    input: Record<string, unknown>;
    locale: Locale;
    id: string | undefined;
    page: NonNullable<Awaited<ReturnType<typeof scenarioState>>['page']>;
    result: (data: unknown, id?: string) => ActionResult;
};

type PageHandler = (run: ScenarioRun) => Promise<ActionResult>;

const characterOk = async (
    actor: Actor,
    characterId: string | null | undefined
) => {
    if (!(await characterInCampaign(actor.campaignId, characterId)))
        throw new ContentError(API_ERRORS.SCENARIO_CHARACTER_INVALID, 400);
};

export async function createPage({
    actor,
    input,
    locale,
    result,
}: Omit<ScenarioRun, 'page' | 'id'>): Promise<ActionResult> {
    const body = parseInput(createScenarioPageSchema, input.data);

    await characterOk(actor, body.characterId);

    const content: ScenarioContent = {
        legend:
            body.kind === 'scene'
                ? buildDefaultLegend(await getTranslator(locale, 'scenario'))
                : [],
        sections: [
            newSection(
                (await getTranslator(locale, 'assistant'))(
                    body.kind === 'hero'
                        ? 'defaults.firstChapter'
                        : 'defaults.firstSection'
                )
            ),
        ],
    };

    const last = await prisma.scenarioPage.aggregate({
        where: { campaignId: actor.campaignId },
        _max: { sortOrder: true },
    });

    return result(
        toSummary(
            await prisma.scenarioPage.create({
                data: {
                    ...body,
                    campaignId: actor.campaignId,
                    sortOrder: (last._max.sortOrder ?? -1) + 1,
                    ...contentWrite(body.title, content),
                },
                select: SUMMARY_SELECT,
            })
        )
    );
}

async function deletePage({
    actor,
    page,
    id,
    result,
}: ScenarioRun): Promise<ActionResult> {
    const orphanUrls = await pendingSlideUrls(actor.campaignId, page.id);

    await markIfCompendiumBound(actor.campaignId, [page.id]);

    afterContentCommit(() => discardSlideFiles(actor.campaignId, orphanUrls));
    await prisma.scenarioPage.delete({ where: { id: page.id } });
    await prisma.compendiumEntry.deleteMany({
        where: {
            campaignId: actor.campaignId,
            kind: 'scenarioPages',
            localId: page.id,
        },
    });

    return result({ deleted: true }, id);
}

export async function saveContent(
    run: ScenarioRun,
    operation: string
): Promise<ActionResult> {
    const { actor, input, page, id, result } = run;

    let next: unknown = input.content;

    if (operation === 'restore') {
        const version = await prisma.scenarioPageVersion.findFirst({
            where: { id: String(input.versionId), pageId: page.id },
        });

        if (!version)
            throw new ContentError(API_ERRORS.SCENARIO_VERSION_NOT_FOUND, 404);

        next = readContentStrict(version.content);
    } else if (operation !== 'save')
        next = transformScenarioContent(
            readContentStrict(page.content),
            operation,
            input as Parameters<typeof transformScenarioContent>[2]
        );

    const saved = await saveScenarioContent(actor, page.id, next, page.version);

    if (operation === 'section.patch')
        await markPlayedWhenComplete(page.id, next as ScenarioContent);

    return result(saved, id);
}

async function markPlayedWhenComplete(
    pageId: string,
    content: ScenarioContent
) {
    if (!content.sections.length || !content.sections.every((s) => s.played))
        return;

    await prisma.scenarioPage.updateMany({
        where: { id: pageId, kind: 'scene', status: { not: 'played' } },
        data: { status: 'played', playedAt: new Date() },
    });
}

function playedAtChange(from: string, to: string | undefined) {
    if (to === undefined || to === from) return {};

    return { playedAt: to === 'played' ? new Date() : null };
}

export const PAGE_HANDLERS: Record<string, PageHandler> = {
    meta: async ({ actor, input, page, id, result }) => {
        const body = parseInput(updateScenarioMetaSchema, input.patch);

        await characterOk(actor, body.characterId);
        await markIfCompendiumBound(actor.campaignId, [page.id]);

        const completesScene =
            page.kind === 'scene' &&
            body.status === 'played' &&
            page.status !== 'played';

        const stored = readContentStrict(page.content);

        const content = completesScene
            ? {
                  ...stored,
                  sections: stored.sections.map((s) => ({
                      ...s,
                      played: true,
                  })),
              }
            : stored;

        return result(
            toSummary(
                await prisma.scenarioPage.update({
                    where: { id: page.id },
                    data: {
                        ...body,
                        ...playedAtChange(page.status, body.status),
                        ...(completesScene && { version: { increment: 1 } }),
                        ...contentWrite(body.title ?? page.title, content),
                    },
                    select: SUMMARY_SELECT,
                })
            ),
            id
        );
    },
    delete: deletePage,
};

type ReadHandler = (
    actor: Actor,
    input: Record<string, unknown>
) => Promise<unknown>;

export const READ_HANDLERS: Record<string, ReadHandler> = {
    list: (actor) => listPages(actor.campaignId),
    mentions: (actor, input) =>
        searchScenarioMentions(
            actor.campaignId,
            String(input.query ?? '')
                .trim()
                .slice(0, 60)
        ),
    search: (actor, input) =>
        searchScenarioPages(
            actor.campaignId,
            String(input.query).trim().slice(0, 200)
        ),
};
