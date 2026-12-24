import type { LedgerEntry } from '@/systems/wfrp/rules/public';
import {
    allocatePicks,
    inPool,
    poolKnown,
    type SpellPick,
    spellXpPrice,
} from '@/systems/wfrpmagic/rules/spell-picks';

export type SpellPurchaseCtx = {
    picks: SpellPick[];
    known: string[];
    lists: Readonly<Record<string, readonly string[]>>;
};

export type SpellQuote =
    | { cost: number; from: number }
    | { error: 'UNKNOWN_KEY' | 'AT_LIMIT' | 'FREE_PICK' };

/** Spells already bought with XP stay outside the free picks */
export const boughtSpellsOf = (ledger: readonly LedgerEntry[]): Set<string> =>
    new Set(ledger.filter((e) => e.kind === 'spell').map((e) => e.key));

/** Price of one more spell from a talent pool, or why it cannot be bought */
export function quoteSpell(
    ctx: SpellPurchaseCtx,
    bought: ReadonlySet<string>,
    id: string
): SpellQuote {
    const listsOf = (key: string) => ctx.lists[key] ?? [];

    if (ctx.known.includes(id)) return { error: 'AT_LIMIT' };

    const matching = ctx.picks.filter((p) => inPool(p, listsOf(id)));

    const priced = matching.filter((p) => p.xp);

    if (priced.length === 0) return { error: 'UNKNOWN_KEY' };

    const { chosen } = allocatePicks(ctx.known, ctx.picks, listsOf, bought);

    if (matching.some((p) => chosen[ctx.picks.indexOf(p)].length < p.count))
        return { error: 'FREE_PICK' };

    return priced
        .map((p) => {
            const from = poolKnown(p, ctx.known, listsOf);

            return { cost: spellXpPrice(p, from) ?? 0, from };
        })
        .reduce((best, q) => (q.cost < best.cost ? q : best));
}
