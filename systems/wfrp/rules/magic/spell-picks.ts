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
