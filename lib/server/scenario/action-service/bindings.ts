import { readContentStrict } from '../page-store';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { ContentError } from '@/lib/server/content/errors';
import { unique } from '@/lib/utils/common/collections';
import type { ScenarioContent } from '@/types/campaign/scenario';

const bindingsOf = (content: ScenarioContent) => {
    const rows = content.sections.flatMap((s) => s.rows);

    return {
        reveals: content.sections.flatMap(({ reveal }) =>
            reveal?.mode === 'afterSection' ? [reveal] : []
        ),
        battleIds: rows.flatMap(({ battleId }) => battleId || []),
        slides: rows.flatMap(({ slide }) => slide ?? []),
    };
};

const without = <T>(items: T[], stored: T[], keyOf: (item: T) => string) => {
    const known = new Set(stored.map(keyOf));

    return items.filter((item) => !known.has(keyOf(item)));
};

/** Bindings to targets the page does not have yet. A copied row or section gets a new id, so a target counts as known wherever on the page it stands. */
function newBindings(next: ScenarioContent, stored: ScenarioContent) {
    const [now, before] = [bindingsOf(next), bindingsOf(stored)];

    return {
        reveals: without(now.reveals, before.reveals, (r) =>
            JSON.stringify([r.pageId, r.sectionId])
        ),
        battleIds: without(now.battleIds, before.battleIds, (id) => id),
        slides: without(now.slides, before.slides, (s) =>
            JSON.stringify([s.deckId, s.slideId])
        ),
    };
}

const idsOf = (list: unknown) =>
    new Set(
        (Array.isArray(list) ? list : []).map(
            (item: { id?: unknown } | null) => item?.id
        )
    );

export async function assertBindingsAvailable(
    campaignId: string,
    next: ScenarioContent,
    stored: ScenarioContent
): Promise<void> {
    const { reveals, battleIds, slides } = newBindings(next, stored);

    const ownedBy = (ids: string[]) => ({
        campaignId,
        id: { in: unique(ids) },
    });

    if (reveals.length) {
        const pages = await prisma.scenarioPage.findMany({
            where: ownedBy(reveals.map((r) => r.pageId)),
            select: { id: true, content: true },
        });

        const sections = new Map(
            pages.map((p) => [
                p.id,
                idsOf(readContentStrict(p.content).sections),
            ])
        );

        if (!reveals.every((r) => sections.get(r.pageId)?.has(r.sectionId)))
            throw new ContentError(
                API_ERRORS.ASSISTANT_OPEN_SECTION_UNAVAILABLE,
                422
            );
    }

    if (battleIds.length) {
        const battles = idsOf(
            await prisma.battleScene.findMany({
                where: ownedBy(battleIds),
                select: { id: true },
            })
        );

        if (!battleIds.every((id) => battles.has(id)))
            throw new ContentError(API_ERRORS.BATTLE_UNAVAILABLE, 422);
    }

    if (slides.length) {
        const decks = await prisma.slideDeck.findMany({
            where: ownedBy(slides.map((s) => s.deckId)),
            select: { id: true, slides: true },
        });

        const slideIds = new Map(decks.map((d) => [d.id, idsOf(d.slides)]));

        if (!slides.every((s) => slideIds.get(s.deckId)?.has(s.slideId)))
            throw new ContentError(API_ERRORS.SCENARIO_SLIDE_UNAVAILABLE, 422);
    }
}
