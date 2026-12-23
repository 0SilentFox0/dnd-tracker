import type { PickerContext } from '@/components/choices/picker/ChoicePicker';
import {
    pickerBase,
    pickerContextFor,
} from '@/components/choices/picker/picker-context';
import type { QuizBoardView } from '@/lib/hooks/characters';
import type { BoardItem } from '@/lib/utils/characters/quiz/board';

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
