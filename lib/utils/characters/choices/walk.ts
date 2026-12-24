import { backgroundFields } from '@/lib/utils/backgrounds/selection';
import { classChoiceDefs } from '@/lib/utils/characters/choices/class-choices';
import {
    type ChoiceOwnerVisit,
    type ChoiceRefs,
    type ChoiceWalkState,
    type PickVisit,
    walkOwners,
    type WalkRefs,
} from '@/lib/utils/characters/choices/owners';
import { pruneOwnerPicks } from '@/lib/utils/characters/choices/prune';
import { proficientSkills } from '@/lib/utils/characters/skills';
import {
    isSkillKey,
    type SkillKey,
} from '@/lib/utils/rules/systems/skill-keys';
import { maxSlotLevelFor } from '@/lib/utils/spells/class-slots';
import type { BackgroundData } from '@/types/backgrounds';
import type {
    CharacterFeat,
    ChoiceRace,
    ChoicesState,
    FeatData,
    Picks,
} from '@/types/choices';
import type {
    CharacterClassEntry,
    GameClassData,
    ResolvedClassEntry,
    Subclass,
} from '@/types/classes';

export type ChoiceOwnerRef =
    | { kind: 'race'; race: ChoiceRace }
    | { kind: 'background'; background: BackgroundData }
    | { kind: 'backgroundFeat'; background: BackgroundData; feat: FeatData }
    | {
          kind: 'class';
          entry: CharacterClassEntry;
          cls: GameClassData;
          subclass: Subclass | null;
      }
    | { kind: 'feat'; entry: CharacterFeat; feat: FeatData; index: number };

export interface HeroOwnerVisit extends ChoiceOwnerVisit {
    owner: ChoiceOwnerRef;
}

/** Race → background (+ origin feat) → classes → feats; owners with a missing definition are skipped. */
export function forEachChoiceOwner(
    state: ChoiceWalkState,
    refs: WalkRefs,
    visit: (v: HeroOwnerVisit) => void,
    opts: { level: number; classMode: boolean }
): void {
    const { level } = opts;

    if (refs.race)
        visit({
            owner: { kind: 'race', race: refs.race },
            choiceOwner: 'race',
            defs: refs.race.choices,
            picks: state.raceChoices,
            level,
            columns: [],
            path: 'raceChoices',
            legacyPath: 'race',
        });

    if (!opts.classMode) return;

    const background = state.backgroundId
        ? refs.backgroundsById?.[state.backgroundId]
        : null;

    if (background) {
        visit({
            owner: { kind: 'background', background },
            choiceOwner: 'background',
            defs: background.choices,
            picks: state.backgroundChoices ?? {},
            level,
            columns: [],
            path: 'backgroundChoices',
            legacyPath: `background:${background.id}`,
        });

        const feat = background.originFeatId
            ? refs.featsById[background.originFeatId]
            : undefined;

        if (feat)
            visit({
                owner: { kind: 'backgroundFeat', background, feat },
                choiceOwner: 'feat',
                defs: feat.choices,
                picks: state.backgroundFeatPicks ?? {},
                level,
                columns: [],
                path: 'backgroundFeatPicks',
                legacyPath: `background:${background.id}:feat:${feat.id}`,
            });
    }

    for (const [index, entry] of state.classes.entries()) {
        const cls = refs.classesById[entry.classId];

        if (!cls) continue;

        const subclass =
            'subclass' in entry
                ? (entry as ResolvedClassEntry).subclass
                : (cls.subclasses.find((s) => s.id === entry.subclassId) ??
                  null);

        visit({
            owner: { kind: 'class', entry, cls, subclass },
            choiceOwner: 'class',
            defs: classChoiceDefs(cls, subclass, index > 0),
            picks: entry.choices ?? {},
            level: entry.level,
            columns: cls.columns ?? [],
            maxSlotLevel: maxSlotLevelFor({ ...entry, class: cls, subclass }),
            path: `classes.${entry.classId}`,
            legacyPath: `class:${entry.classId}`,
        });
    }

    state.feats.forEach((entry, index) => {
        const feat = refs.featsById[entry.id];

        if (feat)
            visit({
                owner: { kind: 'feat', entry, feat, index },
                choiceOwner: 'feat',
                defs: feat.choices,
                picks: entry.picks ?? {},
                level,
                columns: [],
                path: `feats.${index}`,
                legacyPath: `feat:${index}`,
            });
    });
}

export function heroChoiceOwners(
    state: ChoiceWalkState,
    refs: WalkRefs,
    opts: { level: number; classMode: boolean }
): HeroOwnerVisit[] {
    const owners: HeroOwnerVisit[] = [];

    forEachChoiceOwner(state, refs, (owner) => owners.push(owner), opts);

    return owners;
}

export const visitPicks = (
    state: ChoicesState,
    refs: WalkRefs,
    opts: { level: number; classMode: boolean }
): PickVisit[] => walkOwners(heroChoiceOwners(state, refs, opts), refs);

export function countFeats(
    visits: readonly PickVisit[],
    state: ChoicesState,
    classMode: boolean
): Map<string, number> {
    const counts = new Map<string, number>();

    const add = (id: string) => counts.set(id, (counts.get(id) ?? 0) + 1);

    for (const v of visits)
        if (v.choice.kind === 'feat') v.picks.forEach((p) => add(p.id));

    if (classMode) state.feats.forEach((f) => add(f.id));

    return counts;
}

export const skillPicksOf = (
    visits: readonly PickVisit[],
    kind: 'skill' | 'expertise'
): SkillKey[] => [
    ...new Set(
        visits
            .filter((v) => v.open && v.choice.kind === kind)
            .flatMap((v) => v.picks.map((p) => p.id).filter(isSkillKey))
    ),
];

export const skillFlags = (raw: unknown): SkillKey[] => proficientSkills(raw);

/** Skills the background and the picks give, without the class list */
export const grantedSkills = (
    state: Pick<ChoicesState, 'backgroundId'>,
    refs: Pick<WalkRefs, 'backgroundsById'>,
    visits: readonly PickVisit[]
): SkillKey[] => [
    ...((state.backgroundId &&
        refs.backgroundsById?.[state.backgroundId]?.skillProficiencies) ||
        []),
    ...skillPicksOf(visits, 'skill'),
];

/** `hero` also drops what its level does not allow: without it a saved hero keeps every known pick */
export const prunePicks = (
    state: ChoicesState,
    refs: ChoiceRefs,
    hero?: { level: number }
): ReturnType<typeof pruneOwnerPicks> =>
    pruneOwnerPicks(
        state,
        heroChoiceOwners(state, refs, {
            level: hero?.level ?? 0,
            classMode: true,
        }),
        refs,
        { byLevel: !!hero }
    );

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
