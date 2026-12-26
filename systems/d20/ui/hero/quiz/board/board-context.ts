import type { QuizBoardView } from '@/systems/d20/hooks/hero';
import type { PickerContext } from '@/systems/d20/rules/choices/options/pick-rows';
import type { BoardItem } from '@/systems/d20/rules/quiz/board';
import {
    pickerBase,
    pickerContextFor,
} from '@/systems/d20/ui/hero/choices/picker/picker-context';

/** The choices a feat brings follow the level of the hero */
export const featContext = (ctx: PickerContext): PickerContext => ({
    ...ctx,
    level: ctx.totalLevel,
    columns: [],
});

export function pickerContextOf(
    board: QuizBoardView,
    { step, within }: BoardItem
): PickerContext {
    if (within) return featContext(pickerContextOf(board, within.item));

    const { data, refs, hero } = board;

    return pickerContextFor(
        pickerBase(data, refs, hero),
        step,
        data,
        refs,
        hero.level
    );
}
