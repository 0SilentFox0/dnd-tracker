import { backgroundFields } from '@/lib/utils/backgrounds/selection';
import {
    isChoiceOpen,
    resolveChoiceCount,
} from '@/lib/utils/characters/choices/count';
import {
    type ChoiceOwnerVisit,
    type ChoiceRefs,
    forEachChoiceOwner,
} from '@/lib/utils/characters/choices/walk';
import type { Choice, ChoicePick, ChoicesState, Picks } from '@/types/choices';
import type { CharacterClassEntry } from '@/types/classes';

type LevelOf = Pick<ChoiceOwnerVisit, 'choiceOwner' | 'level' | 'columns'>;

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

function known(choice: Choice, pick: ChoicePick, refs: ChoiceRefs): boolean {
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
    refs: ChoiceRefs,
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

                const feat =
                    choice.kind === 'feat' && nested
                        ? refs.featsById[p.id]
                        : undefined;

                return [
                    feat && p.picks
                        ? {
                              ...p,
                              picks: prune(
                                  feat.choices,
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

/** `hero` also drops what its level does not allow: without it a saved hero keeps every known pick */
export function prunePicks(
    state: ChoicesState,
    refs: ChoiceRefs,
    hero?: { level: number }
): { state: ChoicesState; dropped: number } {
    const count = { n: 0 };

    const pruned = new Map<unknown, Picks>();

    forEachChoiceOwner(
        state,
        refs,
        ({ owner, defs, picks, choiceOwner, level, columns }) => {
            const key =
                owner.kind === 'class'
                    ? owner.entry
                    : owner.kind === 'feat'
                      ? owner.entry
                      : owner.kind;

            pruned.set(
                key,
                prune(
                    defs,
                    picks,
                    refs,
                    count,
                    owner.kind !== 'feat' && owner.kind !== 'backgroundFeat',
                    hero && { choiceOwner, level, columns }
                )
            );
        },
        { level: hero?.level ?? 0, classMode: true }
    );

    const prunedOrDropAll = (key: unknown, picks: Picks) =>
        pruned.get(key) ?? prune([], picks, refs, count, false);

    const raceChoices = prunedOrDropAll('race', state.raceChoices);

    const classes = state.classes.map((e) => {
        const picks = pruned.get(e);

        if (!picks || !e.choices) return e;

        return Object.keys(picks).length > 0
            ? { ...e, choices: picks }
            : {
                  classId: e.classId,
                  level: e.level,
                  ...(e.subclassId && { subclassId: e.subclassId }),
              };
    });

    const feats = state.feats.flatMap((f) => {
        const picks = pruned.get(f);

        if (!picks) {
            count.n += 1;

            return [];
        }

        return [f.picks ? { ...f, picks } : f];
    });

    const backgroundFields =
        state.backgroundId !== undefined
            ? {
                  backgroundChoices: prunedOrDropAll(
                      'background',
                      state.backgroundChoices ?? {}
                  ),
                  backgroundFeatPicks: prunedOrDropAll(
                      'backgroundFeat',
                      state.backgroundFeatPicks ?? {}
                  ),
              }
            : {};

    return {
        state: { ...state, ...backgroundFields, raceChoices, feats, classes },
        dropped: count.n,
    };
}

interface FormWithChoices {
    basicInfo: { classes?: CharacterClassEntry[] };
    choices?: Partial<
        Pick<
            ChoicesState,
            'backgroundId' | 'backgroundChoices' | 'backgroundFeatPicks'
        >
    > & { raceChoices: Picks; feats: ChoicesState['feats'] };
}

export function pruneFormChoices<T extends FormWithChoices>(
    data: T,
    refs: ChoiceRefs,
    hero?: { level: number }
): T {
    const classes = data.basicInfo.classes ?? [];

    if (!data.choices && !classes.some((e) => e.choices)) return data;

    const { state } = prunePicks(
        {
            ...data.choices,
            raceChoices: data.choices?.raceChoices ?? {},
            feats: data.choices?.feats ?? [],
            classes,
        },
        refs,
        hero
    );

    return {
        ...data,
        ...(data.choices && {
            choices: {
                ...data.choices,
                ...backgroundFields(state),
                raceChoices: state.raceChoices,
                feats: state.feats,
            },
        }),
        basicInfo: {
            ...data.basicInfo,
            ...(data.basicInfo.classes && { classes: state.classes }),
        },
    };
}
