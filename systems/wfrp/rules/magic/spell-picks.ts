import { isRecord } from '@/lib/utils/common/is-record';
import {
    type SpellXpKind,
    WfrpSpellPickSchema,
} from '@/systems/wfrp/rules/ability-effects-talent';

export type SpellPick = {
    source: string;
    lists: string[];
    count: number;
    xp?: SpellXpKind;
};

export type PickFeats = ReadonlyMap<string, { abilities?: unknown }>;

export type PickAllocation = { chosen: string[][]; outside: string[] };

/** One entry per `wfrpSpellPick` effect of the bought talents; `source` is the feat id */
export function spellPicksOf(
    talents: Readonly<Record<string, number>>,
    feats: PickFeats
): SpellPick[] {
    return Object.entries(talents).flatMap(([id, rank]) => {
        const abilities = rank > 0 ? feats.get(id)?.abilities : undefined;

        if (!Array.isArray(abilities)) return [];

        return abilities.flatMap((a) =>
            isRecord(a) &&
            isRecord(a.trigger) &&
            a.trigger.event === 'passive' &&
            Array.isArray(a.effects)
                ? a.effects.flatMap((e): SpellPick[] => {
                      const parsed = WfrpSpellPickSchema.safeParse(e);

                      return parsed.success
                          ? [
                                {
                                    source: id,
                                    lists: parsed.data.spellLists,
                                    count: parsed.data.count,
                                    ...(parsed.data.xp
                                        ? { xp: parsed.data.xp }
                                        : {}),
                                },
                            ]
                          : [];
                  })
                : []
        );
    });
}

export const inPool = (pick: SpellPick, lists: readonly string[]): boolean =>
    lists.some((l) => pick.lists.includes(l));

/** Hands each known spell to the first pick with room; the rest (and `skip`, e.g. bought with XP) stay out of the free pool */
export function allocatePicks(
    known: readonly string[],
    picks: readonly SpellPick[],
    listsOf: (id: string) => readonly string[],
    skip: ReadonlySet<string> = new Set()
): PickAllocation {
    const chosen: string[][] = picks.map(() => []);

    const outside: string[] = [];

    for (const id of known) {
        if (skip.has(id)) continue;

        const lists = listsOf(id);

        const at = picks.findIndex(
            (p, i) => chosen[i].length < p.count && inPool(p, lists)
        );

        if (at < 0) outside.push(id);
        else chosen[at].push(id);
    }

    return { chosen, outside };
}

/** A player may add only spells that land in a pick; removals and untouched old picks never block */
export function pickViolation(input: {
    picks: readonly SpellPick[];
    current: readonly string[];
    next: readonly string[];
    listsOf: (id: string) => readonly string[];
    bought?: ReadonlySet<string>;
}): boolean {
    const { picks, current, next, listsOf, bought } = input;

    const kept = next.filter((id) => current.includes(id));

    const added = next.filter((id) => !current.includes(id));

    if (added.length === 0) return false;

    const { outside } = allocatePicks(
        [...kept, ...added],
        picks,
        listsOf,
        bought
    );

    return added.some((id) => outside.includes(id));
}

/** Known spells that fall in the pool of a pick (free picks, bought and manual alike) */
export const poolKnown = (
    pick: SpellPick,
    known: readonly string[],
    listsOf: (id: string) => readonly string[]
): number => known.filter((id) => inPool(pick, listsOf(id))).length;

/** XP for the next spell: Arcane p115 steps of 5, Petty p123 +50 each, Witch! p128 200 +100 each (counted past the free picks) */
export function spellXpPrice(pick: SpellPick, poolSize: number): number | null {
    if (pick.xp === 'arcane')
        return 100 * Math.min(5, 1 + Math.floor(Math.max(0, poolSize - 1) / 5));

    if (pick.xp === 'petty')
        return 50 * Math.max(1, poolSize - pick.count + 1);

    if (pick.xp === 'witch')
        return 200 + 100 * Math.max(0, poolSize - pick.count);

    return null;
}
