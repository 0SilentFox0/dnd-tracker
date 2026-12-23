import { readContentStrict } from '../page-store';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { ContentError } from '@/lib/server/content/errors';
import type { ScenarioContent } from '@/types/scenario';

const byId = <T extends { id: string }>(items: T[]) =>
    new Map(items.map((item) => [item.id, item]));

const unique = (ids: string[]) => [...new Set(ids)];

/** Bindings the save adds or changes: the rest were checked when they were made. */
function changedBindings(next: ScenarioContent, stored: ScenarioContent) {
    const sections = byId(stored.sections);

    const rows = byId(stored.sections.flatMap((s) => s.rows));

    const nextRows = next.sections.flatMap((s) => s.rows);

    return {
        reveals: next.sections.flatMap(({ id, reveal }) => {
            if (reveal?.mode !== 'afterSection') return [];

            const old = sections.get(id)?.reveal;

            return old?.mode === 'afterSection' &&
                old.pageId === reveal.pageId &&
                old.sectionId === reveal.sectionId
                ? []
                : [reveal];
        }),
        battleIds: nextRows.flatMap(({ id, battleId }) =>
            battleId && battleId !== rows.get(id)?.battleId ? [battleId] : []
        ),
        slides: nextRows.flatMap(({ id, slide }) => {
            const old = rows.get(id)?.slide;

            return slide &&
                !(
                    old?.deckId === slide.deckId &&
                    old.slideId === slide.slideId
                )
                ? [slide]
                : [];
        }),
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
    const { reveals, battleIds, slides } = changedBindings(next, stored);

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
        const battles = byId(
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
