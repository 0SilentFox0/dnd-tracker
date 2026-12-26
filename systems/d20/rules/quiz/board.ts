import {
    abilityPicksOf,
    abilityScoreDelta,
    applyDelta,
} from '@/systems/d20/rules/choices/ability';
import {
    isChoiceOpen,
    resolveChoiceCount,
} from '@/systems/d20/rules/choices/count';
import { broughtBy } from '@/systems/d20/rules/choices/engine';
import type { ChoiceHero } from '@/systems/d20/rules/choices/hero';
import {
    pendingIssues,
    resolvedPickCount,
} from '@/systems/d20/rules/choices/pending';
import { CLASS_SKILLS_PATH } from '@/systems/d20/rules/choices/sources/class-skills';
import {
    countFeats,
    forEachChoiceOwner,
    visitPicks,
} from '@/systems/d20/rules/choices/walk';
import {
    ownerName,
    picksAtStep,
    withStepPicks,
    type WizardStep,
} from '@/systems/d20/rules/choices/wizard';
import type { ChoiceIssue, ChoicesState } from '@/systems/d20/types/choices';
import type { Choice, FeatData } from '@/systems/d20/types/choices';
import type { ChoiceRefs, WalkRefs } from '@/systems/d20/types/owners';
import type { ChoicePick } from '@/types/characters/picks';

export type BoardKind = 'kit' | 'style' | 'mastery' | 'choice';

export interface BoardItem {
    step: WizardStep & { choice: Choice };
    kind: BoardKind;
    picked: number;
    target: number;
    /** the pick of another item whose feat brings this choice */
    within?: { item: BoardItem; index: number };
}

const ORIGIN_PATH = 'originFeat';

const originIndexes = ({ feats }: ChoicesState): number[] =>
    feats.flatMap((f, i) => (f.source === 'origin' ? [i] : []));

const MASTERY_ID = /^weapon-mastery(-|$)/;

const ORDER: BoardKind[] = ['kit', 'style', 'mastery', 'choice'];

export const boardKindOf = (choice: Choice): BoardKind => {
    if (choice.atCreation) return 'kit';

    if (choice.kind === 'option' && MASTERY_ID.test(choice.id))
        return 'mastery';

    return choice.kind === 'feat' && choice.featTypes?.includes('fightingStyle')
        ? 'style'
        : 'choice';
};

/** Choices of the feats picked in an item, right after it: each is a category of its own */
function withNested(
    item: BoardItem,
    state: ChoicesState,
    refs: Pick<WalkRefs, 'featsById'>,
    level: number
): BoardItem[] {
    const { step } = item;

    const nested = boardPicks(state, item).flatMap((pick, index) => {
        const brought = broughtBy(step.choice, pick, refs);

        if (!brought) return [];

        const path =
            step.path === ORIGIN_PATH
                ? `feats.${originIndexes(state)[index]}`
                : `${step.key}.${index}`;

        return brought.choices.flatMap((choice) => {
            const target = resolveChoiceCount(choice, level);

            if (!isChoiceOpen(choice, level, 'feat') || target === 0) return [];

            return withNested(
                {
                    kind: 'choice',
                    picked: resolvedPickCount(
                        choice,
                        pick.picks?.[choice.id] ?? [],
                        refs.featsById
                    ),
                    target,
                    step: {
                        key: `${path}.${choice.id}`,
                        kind: 'choice',
                        source: { owner: 'feat', name: brought.name },
                        path,
                        choice,
                    },
                    within: { item, index },
                },
                state,
                refs,
                level
            );
        });
    });

    return [item, ...nested];
}

/** Every choice of a hero being created, answered or not; a fighting style keeps the choices it brings inside its own panel */
export function boardItems(
    state: ChoicesState,
    refs: WalkRefs & { feats: readonly FeatData[] },
    hero: { level: number; classMode: boolean },
    labels: { origin: string }
): { combat: BoardItem[]; choices: BoardItem[] } {
    const items: BoardItem[] = [];

    forEachChoiceOwner(
        state,
        refs,
        ({ owner, choiceOwner, defs, picks, level, columns, path }) => {
            if (owner.kind === 'feat') return;

            const isFirstClass =
                owner.kind === 'class' && owner.entry === state.classes[0];

            for (const choice of defs) {
                const kind = boardKindOf(choice);

                const shown =
                    kind === 'kit'
                        ? isFirstClass
                        : isChoiceOpen(choice, level, choiceOwner);

                const target = resolveChoiceCount(choice, level, columns);

                if (!shown || target === 0) continue;

                items.push({
                    kind,
                    picked: resolvedPickCount(
                        choice,
                        picks[choice.id] ?? [],
                        refs.featsById
                    ),
                    target,
                    step: {
                        key: `${path}.${choice.id}`,
                        kind: 'choice',
                        source: { owner: owner.kind, name: ownerName(owner) },
                        path,
                        choice,
                        ...(owner.kind === 'class' && {
                            classId: owner.entry.classId,
                        }),
                    },
                });
            }
        },
        hero
    );

    const freeOrigin =
        hero.classMode &&
        !state.backgroundId &&
        refs.feats.some((f) => f.type === 'origin');

    if (freeOrigin)
        items.push({
            kind: 'choice',
            picked: state.feats.filter((f) => f.source === 'origin').length,
            target: 1,
            step: {
                key: ORIGIN_PATH,
                kind: 'choice',
                source: { owner: 'feat', name: '' },
                path: ORIGIN_PATH,
                choice: {
                    id: 'origin',
                    label: labels.origin,
                    level: 1,
                    count: 1,
                    kind: 'feat',
                    featTypes: ['origin'],
                },
            },
        });

    return {
        combat: items
            .filter((i) => i.kind !== 'choice')
            .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)),
        choices: items
            .filter((i) => i.kind === 'choice')
            .flatMap((i) => withNested(i, state, refs, hero.level)),
    };
}

export function boardPicks(
    state: ChoicesState,
    { step, within }: BoardItem
): ChoicePick[] {
    if (within)
        return (
            boardPicks(state, within.item)[within.index]?.picks?.[
                step.choice.id
            ] ?? []
        );

    return step.path === ORIGIN_PATH
        ? state.feats
              .filter((f) => f.source === 'origin')
              .map(({ id, picks }) => ({ id, ...(picks && { picks }) }))
        : picksAtStep(state, step);
}

export function withBoardPicks(
    state: ChoicesState,
    { step, within }: BoardItem,
    list: ChoicePick[]
): ChoicesState {
    if (within)
        return withBoardPicks(
            state,
            within.item,
            boardPicks(state, within.item).map((p, i) =>
                i === within.index
                    ? { ...p, picks: { ...p.picks, [step.choice.id]: list } }
                    : p
            )
        );

    return step.path === ORIGIN_PATH
        ? {
              ...state,
              feats: [
                  ...state.feats.filter((f) => f.source !== 'origin'),
                  ...list.map((p) => ({ ...p, source: 'origin' as const })),
              ],
          }
        : withStepPicks(state, step, list);
}

const under = (path: string, root: string) =>
    path === root || path.startsWith(`${root}.`);

const issueRoot = ({ step }: BoardItem) =>
    step.path === ORIGIN_PATH ? 'feats' : step.key;

/** `nested` are the items that show the issues below their own keys themselves */
export const boardError = (
    issues: readonly ChoiceIssue[],
    item: BoardItem,
    nested: readonly BoardItem[] = []
): string | undefined => {
    const inner = nested.filter(
        (n) => n.within?.item.step.key === item.step.key
    );

    return issues.find(
        (i) =>
            under(i.path, issueRoot(item)) &&
            !inner.some((n) => under(i.path, issueRoot(n)))
    )?.message;
};

/** The step of the first refused answer */
export const issueStep = (
    combat: readonly BoardItem[],
    issues: readonly ChoiceIssue[]
): 'combat' | 'skills' | 'choices' => {
    if (combat.some((item) => boardError(issues, item))) return 'combat';

    return issues.some((i) => i.path === CLASS_SKILLS_PATH)
        ? 'skills'
        : 'choices';
};

/** Scores with the picked increases, as the hero's sheet will show them */
export const scoresWithPicks = (
    state: ChoicesState,
    refs: ChoiceRefs,
    { scores, ...hero }: Pick<ChoiceHero, 'level' | 'classMode' | 'scores'>
): ChoiceHero['scores'] => ({
    ...scores,
    ...applyDelta(
        scores,
        abilityScoreDelta([], abilityPicksOf(visitPicks(state, refs, hero)))
    ),
});

/** Whether nothing required is left among the items; the starting kit never blocks. */
export function boardDone(
    items: readonly BoardItem[],
    state: ChoicesState,
    refs: ChoiceRefs,
    hero: Pick<ChoiceHero, 'level' | 'classMode' | 'scores'>
): boolean {
    const visits = visitPicks(state, refs, hero);

    const pending = pendingIssues(visits, {
        ...refs,
        hero: { totalLevel: hero.level, scores: hero.scores },
        takenFeatIds: new Set(
            countFeats(visits, state, hero.classMode, refs).keys()
        ),
    });

    return items.every((item) => {
        if (item.kind === 'kit') return true;

        if (item.step.path === ORIGIN_PATH && item.picked < item.target)
            return false;

        return !boardError(pending, item);
    });
}
