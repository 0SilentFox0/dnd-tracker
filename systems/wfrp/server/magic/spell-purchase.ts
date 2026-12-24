import { readSpellLists } from '@/lib/utils/battle/kit';
import { spellPicksOf } from '@/systems/wfrp/rules/magic/spell-picks';
import {
    boughtSpellsOf,
    quoteSpell,
} from '@/systems/wfrp/rules/magic/spell-purchase';
import type { PurchaseKind } from '@/systems/wfrp/server/careers/purchase-kinds';
import type { Tx } from '@/systems/wfrp/server/locked-character';

async function loadKnownSpells(tx: Tx, characterId: string): Promise<string[]> {
    const row = await tx.character.findUnique({
        where: { id: characterId },
        select: { knownSpells: true },
    });

    const list = row?.knownSpells;

    return Array.isArray(list) ? list.map(String) : [];
}

export const SPELL_PURCHASE: PurchaseKind = {
    async quote(tx, { campaignId, characterId, key, characteristics, feats }) {
        const known = await loadKnownSpells(tx, characterId);

        const rows = await tx.spell.findMany({
            where: { campaignId, id: { in: [...known, key] } },
            select: { id: true, lists: true },
        });

        return {
            quote: quoteSpell(
                {
                    picks: spellPicksOf(characteristics.talents, feats),
                    known,
                    lists: Object.fromEntries(
                        rows.map((r) => [r.id, readSpellLists(r.lists)])
                    ),
                },
                boughtSpellsOf(characteristics.ledger),
                key
            ),
            patch: { knownSpells: [...known, key] },
        };
    },
    async undo(tx, { characterId, key }) {
        const known = await loadKnownSpells(tx, characterId);

        return { knownSpells: known.filter((id) => id !== key) };
    },
};
