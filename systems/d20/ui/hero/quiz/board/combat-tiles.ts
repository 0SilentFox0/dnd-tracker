import { pickerContextOf } from './board-context';

import type { Tile } from '@/components/quiz/TileQuestion';
import { slugTail } from '@/lib/utils/systems-kit/items';
import type { QuizBoardView } from '@/systems/d20/hooks/hero';
import { isUnmet, requirementsOf } from '@/systems/d20/rules/choices/options/requirements';
import type { BoardItem } from '@/systems/d20/rules/quiz/board';
import type { ChoiceOption, FeatData } from '@/systems/d20/types/choices';

const MIN_COLUMNS = 4;

const MAX_COLUMNS = 6;

export const columnsFor = (count: number) =>
    count > 2 * MIN_COLUMNS
        ? MAX_COLUMNS
        : Math.max(MIN_COLUMNS, Math.ceil(count / 2));

export const optionsOf = ({ step }: BoardItem): ChoiceOption[] =>
    step.choice.options ?? [];

export const pickedIds = (board: QuizBoardView, item: BoardItem): string[] =>
    board.picksOf(item).map((p) => p.id);

export const featsOf = (
    { refs }: QuizBoardView,
    { step }: BoardItem
): FeatData[] =>
    refs.feats.filter((f) => step.choice.featTypes?.includes(f.type));

export function styleTiles(board: QuizBoardView, item: BoardItem): Tile[] {
    const { hero } = board;

    const { featCounts } = pickerContextOf(board, item);

    const ids = pickedIds(board, item);

    const taken = (f: FeatData) =>
        !f.repeatable && (featCounts?.get(f.id) ?? 0) > 0;

    return [
        ...optionsOf(item).map((o) => ({ id: o.id, label: o.name })),
        ...featsOf(board, item).map((f) => ({
            id: f.id,
            label: f.name,
            image: f.icon ?? undefined,
            disabled:
                !ids.includes(f.id) &&
                (taken(f) ||
                    requirementsOf(f, {
                        totalLevel: hero.level,
                        level: hero.level,
                        scores: hero.scores,
                    }).some(isUnmet)),
        })),
    ];
}

/** Weapons of the picked starting kit */
export function kitWeapons(board: QuizBoardView): ReadonlySet<string> {
    const item = board.combat.find((i) => i.kind === 'kit');

    const ids = item ? pickedIds(board, item) : [];

    const kit =
        item && optionsOf(item).find((o) => ids.includes(o.id))?.kit;

    return new Set(
        (kit?.items ?? []).map(({ artifact }) => slugTail(artifact))
    );
}
