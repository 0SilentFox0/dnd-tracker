import type { PickerContext } from '@/systems/d20/ui/hero/choices/picker/ChoicePicker';
import {
    pickerBase,
    pickerContextFor,
} from '@/systems/d20/ui/hero/choices/picker/picker-context';
import type { QuizBoardView } from '@/systems/d20/hooks/hero';
import type { BoardItem } from '@/systems/d20/rules/quiz/board';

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
