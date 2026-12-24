import type { QuizBoardView } from '@/systems/d20/hooks/hero';
import type { PickerContext } from '@/systems/d20/rules/choices/pick-rows';
import type { BoardItem } from '@/systems/d20/rules/quiz/board';
import {
    pickerBase,
    pickerContextFor,
} from '@/systems/d20/ui/hero/choices/picker/picker-context';

export const pickerContextOf = (
    { data, refs, hero }: QuizBoardView,
    { step }: BoardItem
): PickerContext =>
    pickerContextFor(
        pickerBase(data, refs, hero),
        step,
        data,
        refs,
        hero.level
    );
