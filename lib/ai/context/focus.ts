import 'server-only';
import { ACTIVE_CHARACTER } from '@/lib/constants/characters';
import { prisma } from '@/lib/db';
import { loadPageForAi } from '@/lib/server/assistant/reads/scenario';
import { ContentError } from '@/lib/server/content/errors';
import { systemServerOf } from '@/lib/server/systems/lookup';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { withStoredColumns } from '@/lib/utils/rules/systems/column-view';
import type { AiFocus } from '@/types/ai';

/** Queries always bind nested ids to the authorized campaign. No unscoped existence lookup. */
/** The figures the system tells of a hero; null for a system on the core's own fields */
async function systemHero(campaignId: string, id: string, rules: Ruleset) {
    const ai = systemServerOf(rules).ai;

    if (!ai?.heroSelect || !ai.hero || !ai.promptMember) return null;

    const row = await prisma.character.findFirst({
        where: { id, campaignId, ...ACTIVE_CHARACTER },
        select: ai.heroSelect,
    });

    return row
        ? {
              kind: 'character' as const,
              character: ai.promptMember(
                  await ai.hero(campaignId, row, rules)
              ),
          }
        : { kind: 'unavailable' as const };
}

export async function loadFocus(
    campaignId: string,
    focus: AiFocus,
    rules: Ruleset
) {
    if (focus.kind === 'campaign') return { kind: 'campaign' as const };

    if (focus.kind === 'character') {
        const own = await systemHero(campaignId, focus.characterId, rules);

        if (own) return own;

        const character = await prisma.character.findFirst({
            where: { id: focus.characterId, campaignId, ...ACTIVE_CHARACTER },
            select: {
                id: true,
                name: true,
                level: true,
                class: true,
                race: true,
                armorClass: true,
                characteristics: true,
            },
        });

        return character
            ? {
                  kind: 'character' as const,
                  character: withStoredColumns(character),
              }
            : { kind: 'unavailable' as const };
    }

    if (focus.kind === 'battle') {
        const battle = await prisma.battleScene.findFirst({
            where: { id: focus.battleId, campaignId },
            select: {
                id: true,
                name: true,
                status: true,
                currentRound: true,
                currentTurnIndex: true,
                version: true,
                rules: true,
            },
        });

        return battle
            ? { kind: 'battle' as const, battle }
            : { kind: 'unavailable' as const };
    }

    try {
        const page = await loadPageForAi(campaignId, focus.pageId);

        const section = focus.sectionId
            ? page.content.sections.find((s) => s.id === focus.sectionId)
            : null;

        if (focus.sectionId && !section)
            return { kind: 'unavailable' as const };

        if (
            focus.rowIds?.some(
                (id) =>
                    !(section ? [section] : page.content.sections).some((s) =>
                        s.rows.some((r) => r.id === id)
                    )
            )
        )
            return { kind: 'unavailable' as const };

        return { kind: 'scenario' as const, page, focus };
    } catch (e) {
        if (e instanceof ContentError && e.status === 404)
            return { kind: 'unavailable' as const };

        throw e;
    }
}
