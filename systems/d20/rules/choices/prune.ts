import { isChoiceOpen, resolveChoiceCount } from '@/systems/d20/rules/choices/count';
import { broughtBy } from '@/systems/d20/rules/choices/engine';
import type { ChoicesState } from '@/systems/d20/types/choices';
import type { Choice } from '@/systems/d20/types/choices';
import type { ChoiceOwnerVisit, ChoiceRefs } from '@/systems/d20/types/owners';
import type { ChoicePick, Picks } from '@/types/characters/picks';

type LevelOf = Pick<ChoiceOwnerVisit, 'choiceOwner' | 'level' | 'columns'>;

type PickRefs = Pick<ChoiceRefs, 'featsById' | 'spellsById'>;

/** What the level leaves of a list: nothing for a choice it has not opened yet, no more than the count for the rest */
const reachable = (
    choice: Choice,
    list: ChoicePick[],
    { choiceOwner, level, columns }: LevelOf
): ChoicePick[] => {
    if (choice.atCreation) return list;

    return isChoiceOpen(choice, level, choiceOwner)
        ? list.slice(0, resolveChoiceCount(choice, level, columns))
        : [];
};

function known(choice: Choice, pick: ChoicePick, refs: PickRefs): boolean {
    if (choice.kind === 'option')
        return !!choice.options?.some((o) => o.id === pick.id);

    if (choice.kind === 'feat')
        return (
            !!refs.featsById[pick.id] ||
            !!choice.options?.some((o) => o.id === pick.id)
        );

    if (choice.kind === 'spell') return !!refs.spellsById[pick.id];

    return true;
}

function prune(
    defs: readonly Choice[],
    picks: Picks,
    refs: PickRefs,
    count: { n: number },
    nested: boolean,
    at?: LevelOf
): Picks {
    const byId = new Map(defs.map((c) => [c.id, c]));

    return Object.fromEntries(
        Object.entries(picks).flatMap(([id, list]) => {
            const choice = byId.get(id);

            if (!choice) {
                count.n += list.length;

                return [];
            }

            const valid = list.flatMap((p) => {
                if (!known(choice, p, refs)) {
                    count.n += 1;

                    return [];
                }

                const brought = nested ? broughtBy(choice, p, refs) : undefined;

                return [
                    brought && p.picks
                        ? {
                              ...p,
                              picks: prune(
                                  brought.choices,
                                  p.picks,
                                  refs,
                                  count,
                                  false,
                                  at && {
                                      ...at,
                                      choiceOwner: 'feat',
                                      columns: [],
                                  }
                              ),
                          }
                        : p,
                ];
            });

            const kept = at ? reachable(choice, valid, at) : valid;

            count.n += valid.length - kept.length;

            return kept.length > 0 ? [[id, kept]] : [];
        })
    );
}

/** Drops the picks no owner offers; `byLevel` also drops what the level of the owner does not allow */
export function pruneOwnerPicks(
    state: ChoicesState,
    owners: readonly ChoiceOwnerVisit[],
    refs: PickRefs,
    { byLevel }: { byLevel: boolean }
): { state: ChoicesState; dropped: number } {
    const count = { n: 0 };

    const offered = new Map(
        owners.map(({ path, defs, picks, choiceOwner, level, columns }) => [
            path,
            prune(
                defs,
                picks,
                refs,
                count,
                choiceOwner !== 'feat',
                byLevel ? { choiceOwner, level, columns } : undefined
            ),
        ])
    );

    const offeredOrNone = (path: string, picks: Picks = {}) =>
        offered.get(path) ?? prune([], picks, refs, count, false);

    const raceChoices = offeredOrNone('raceChoices', state.raceChoices);

    const classes = state.classes.map((e) => {
        const picks = offered.get(`classes.${e.classId}`);

        if (!picks || !e.choices) return e;

        const { choices: _stored, ...entry } = e;

        return Object.keys(picks).length > 0
            ? { ...entry, choices: picks }
            : entry;
    });

    const feats = state.feats.flatMap((f, i) => {
        const picks = offered.get(`feats.${i}`);

        if (!picks) {
            count.n += 1;

            return [];
        }

        return [f.picks ? { ...f, picks } : f];
    });

    const background =
        state.backgroundId !== undefined
            ? {
                  backgroundChoices: offeredOrNone(
                      'backgroundChoices',
                      state.backgroundChoices
                  ),
                  backgroundFeatPicks: offeredOrNone(
                      'backgroundFeatPicks',
                      state.backgroundFeatPicks
                  ),
              }
            : {};

    return {
        state: { ...state, ...background, raceChoices, feats, classes },
        dropped: count.n,
    };
}
