import { ContentError, prisma } from '@/lib/server/systems/kit';
import { readSpellLists } from '@/lib/utils/battle/kit';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { boughtSpellsOf } from '@/systems/wfrp/rules/advancement/spell-purchase';
import { readCharacteristics } from '@/systems/wfrp/rules/characteristics/keys';
import {
    pickViolation,
    spellPicksOf,
} from '@/systems/wfrp/rules/magic/spell-picks';
import { loadFeatsById } from '@/systems/wfrp/server/talent-stats';

/** A player's `knownSpells` write must stay inside the talents' spell picks (DM edits skip this) */
export async function guardWfrpKnownSpells(input: {
    campaignId: string;
    characteristics: unknown;
    current: string[];
    next: string[];
}): Promise<void> {
    const { campaignId, current, next } = input;

    const c = readCharacteristics({ characteristics: input.characteristics });

    const picks = spellPicksOf(
        c.talents,
        await loadFeatsById(prisma, campaignId, Object.keys(c.talents))
    );

    const ids = [...new Set([...current, ...next])];

    const rows = await prisma.spell.findMany({
        where: { campaignId, id: { in: ids } },
        select: { id: true, lists: true },
    });

    const lists = new Map(rows.map((r) => [r.id, readSpellLists(r.lists)]));

    if (
        pickViolation({
            picks,
            current,
            next,
            listsOf: (id) => lists.get(id) ?? [],
            bought: boughtSpellsOf(c.ledger),
        })
    )
        throw new ContentError(WFRP_ERRORS.SPELL_PICK_LIMIT, 409);
}
