import {
    isChoiceOpen,
    resolveChoiceCount,
} from '@/lib/utils/characters/choices/count';
import type { BackgroundData } from '@/types/backgrounds';
import type {
    CharacterFeat,
    Choice,
    ChoiceOwner,
    ChoicePick,
    ChoiceRace,
    FeatData,
    Picks,
    SpellRef,
} from '@/types/choices';
import type {
    CharacterClassEntry,
    ClassColumn,
    GameClassData,
} from '@/types/classes';

/** Library rows the picks of a hero point at */
export interface ChoiceRefs {
    backgroundsById?: Readonly<Record<string, BackgroundData>>;
    race: ChoiceRace | null;
    classesById: Readonly<Record<string, GameClassData>>;
    featsById: Readonly<Record<string, FeatData>>;
    spellsById: Readonly<Record<string, SpellRef>>;
}

/** What a pick of a `feat` choice opens: choices of the feat, or of the option built into the choice */
export function broughtBy(
    choice: Choice,
    { id }: ChoicePick,
    { featsById }: Pick<ChoiceRefs, 'featsById'>
): { name: string; choices: readonly Choice[] } | undefined {
    if (choice.kind !== 'feat') return undefined;

    const option = choice.options?.find((o) => o.id === id);

    return option
        ? { name: option.name, choices: option.choices ?? [] }
        : featsById[id];
}

export type WalkRefs = Pick<
    ChoiceRefs,
    'race' | 'classesById' | 'featsById' | 'backgroundsById'
>;

export interface ChoiceWalkState {
    raceChoices: Picks;
    backgroundId?: string | null;
    backgroundChoices?: Picks;
    backgroundFeatPicks?: Picks;
    classes: readonly CharacterClassEntry[];
    feats: readonly CharacterFeat[];
}

/** One source of choices with what the hero picked from it; the system of the campaign lists them */
export interface ChoiceOwnerVisit {
    choiceOwner: ChoiceOwner;
    defs: readonly Choice[];
    picks: Picks;
    level: number;
    columns: readonly ClassColumn[];
    /** what a spell choice up to `slots` reaches */
    maxSlotLevel?: number;
    /** state path (`raceChoices`, `classes.<id>`, `feats.<i>`) */
    path: string;
    /** grant/ability source path (`race`, `class:<id>`, `feat:<i>`) */
    legacyPath: string;
}

export interface PickVisit {
    choice: Choice;
    picks: ChoicePick[];
    open: boolean;
    target: number;
    path: string;
    maxSlotLevel?: number;
}

/** Every choice of the owners with its picks; a picked feat opens the choices of its own */
export function walkOwners(
    owners: readonly ChoiceOwnerVisit[],
    refs: Pick<ChoiceRefs, 'featsById'>
): PickVisit[] {
    const out: PickVisit[] = [];

    const walk = (
        {
            choiceOwner,
            defs,
            picks,
            level,
            columns,
            maxSlotLevel,
            path,
        }: Omit<ChoiceOwnerVisit, 'legacyPath'>,
        reachable: boolean
    ) => {
        for (const choice of defs) {
            const list = picks[choice.id] ?? [];

            const open = reachable && isChoiceOpen(choice, level, choiceOwner);

            const at = `${path}.${choice.id}`;

            out.push({
                choice,
                picks: list,
                open,
                target: resolveChoiceCount(choice, level, columns),
                path: at,
                ...(maxSlotLevel !== undefined && { maxSlotLevel }),
            });

            list.forEach((pick, i) => {
                const brought = broughtBy(choice, pick, refs);

                if (brought)
                    walk(
                        {
                            choiceOwner: 'feat',
                            defs: brought.choices,
                            picks: pick.picks ?? {},
                            level,
                            columns: [],
                            path: `${at}.${i}`,
                        },
                        open
                    );
            });
        }
    };

    for (const owner of owners) walk(owner, true);

    return out;
}
