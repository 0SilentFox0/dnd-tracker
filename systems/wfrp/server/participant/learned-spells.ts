import { loadFeatsById, prisma } from '@/lib/server/systems/kit';
import type { LearnedSpellsLoader } from '@/lib/server/systems/types';
import { readSpellLists } from '@/lib/utils/battle/kit';
import { logger } from '@/lib/utils/common/logger';
import { WfrpSpellListSchema } from '@/systems/wfrp/rules/ability-effects';
import { WFRP_ADVANCEMENT } from '@/systems/wfrp/rules/advancement';

type SpellRow = { id: string; lists?: unknown };

export const wfrpLearnedSpells: LearnedSpellsLoader = async ({
    character,
    knownSpells,
    context,
}) => {
    const none = { knownSpells, schoolMastery: {} };

    const talents = WFRP_ADVANCEMENT.talentsOf(character);

    if (Object.keys(talents).length === 0) return none;

    try {
        const featsById = await loadFeatsById(
            character.campaignId,
            true,
            context?.featsById
        );

        const wanted = new Set(
            WFRP_ADVANCEMENT.talentGroups(talents, featsById).flatMap((g) =>
                g.abilities.flatMap((a) =>
                    a.trigger.event === 'passive'
                        ? a.effects.flatMap((e) => {
                              const list = WfrpSpellListSchema.safeParse(e);

                              return list.success ? list.data.spellLists : [];
                          })
                        : []
                )
            )
        );

        if (wanted.size === 0) return none;

        const ctxSpells = context?.spells as SpellRow[] | undefined;

        const spells: SpellRow[] =
            (ctxSpells?.some((s) => s.lists !== undefined)
                ? ctxSpells
                : undefined) ??
            (await prisma.spell.findMany({
                where: { campaignId: character.campaignId },
                select: { id: true, lists: true },
            }));

        const granted = spells
            .filter((s) => readSpellLists(s.lists).some((l) => wanted.has(l)))
            .map((s) => s.id);

        return {
            knownSpells: [...new Set([...knownSpells, ...granted])],
            schoolMastery: {},
        };
    } catch (e) {
        logger.error(
            '[battle/learned-spells] wfrp spell lists failed',
            { characterId: character.id },
            e
        );

        return none;
    }
};
