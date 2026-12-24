import {
    abilityPicksOf,
    abilityScoreDelta,
    applyDelta,
} from '@/lib/utils/characters/choices/ability';
import { CLASS_SKILLS_PATH } from '@/lib/utils/characters/choices/class-skills';
import {
    isChoiceOpen,
    resolveChoiceCount,
} from '@/lib/utils/characters/choices/count';
import type {
    ChoiceRefs,
    WalkRefs,
} from '@/lib/utils/characters/choices/owners';
import {
    pendingIssues,
    resolvedPickCount,
} from '@/lib/utils/characters/choices/pending';
import {
    countFeats,
    forEachChoiceOwner,
    visitPicks,
} from '@/lib/utils/characters/choices/walk';
import {
    ownerName,
    picksAtStep,
    withStepPicks,
    type WizardStep,
} from '@/lib/utils/characters/choices/wizard';
import type {
    Choice,
    ChoiceHero,
    ChoiceIssue,
    ChoicePick,
    ChoicesState,
    FeatData,
} from '@/types/choices';

export type BoardKind = 'kit' | 'style' | 'mastery' | 'choice';

export interface BoardItem {
    step: WizardStep & { choice: Choice };
    kind: BoardKind;
    picked: number;
    target: number;
}

const ORIGIN_PATH = 'originFeat';

const MASTERY_ID = /^weapon-mastery(-|$)/;

const ORDER: BoardKind[] = ['kit', 'style', 'mastery', 'choice'];

export const boardKindOf = (choice: Choice): BoardKind => {
    if (choice.atCreation) return 'kit';

    if (choice.kind === 'option' && MASTERY_ID.test(choice.id)) return 'mastery';

    return choice.kind === 'feat' && choice.featTypes?.includes('fightingStyle')
        ? 'style'
        : 'choice';
};

/** Every choice of a hero being created, answered or not; choices nested in a picked feat stay inside it. */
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
        choices: items.filter((i) => i.kind === 'choice'),
    };
}

export const boardPicks = (
    state: ChoicesState,
    { step }: BoardItem
): ChoicePick[] =>
    step.path === ORIGIN_PATH
        ? state.feats
              .filter((f) => f.source === 'origin')
              .map(({ id, picks }) => ({ id, ...(picks && { picks }) }))
        : picksAtStep(state, step);

export const withBoardPicks = (
    state: ChoicesState,
    { step }: BoardItem,
    list: ChoicePick[]
): ChoicesState =>
    step.path === ORIGIN_PATH
        ? {
              ...state,
              feats: [
                  ...state.feats.filter((f) => f.source !== 'origin'),
                  ...list.map((p) => ({ ...p, source: 'origin' as const })),
              ],
          }
        : withStepPicks(state, step, list);

const under = (path: string, root: string) =>
    path === root || path.startsWith(`${root}.`);

export const boardError = (
    issues: readonly ChoiceIssue[],
    { step }: BoardItem
): string | undefined => {
    const root = step.path === ORIGIN_PATH ? 'feats' : step.key;

    return issues.find((i) => under(i.path, root))?.message;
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
            countFeats(visits, state, hero.classMode).keys()
        ),
    });

    return items.every((item) => {
        if (item.kind === 'kit') return true;

        if (item.step.path === ORIGIN_PATH && item.picked < item.target)
            return false;

        return !boardError(pending, item);
    });
}
