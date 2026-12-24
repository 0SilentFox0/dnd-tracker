import type { PickerContext } from '@/systems/d20/rules/choices/pick-rows';
import type { Choice, ChoicePick } from '@/types/choices';

/** What the large view of every kind of choice gets */
export interface ChoiceViewProps {
    choice: Choice;
    value: ChoicePick[];
    target: number;
    ctx: PickerContext;
    onToggle: (id: string) => void;
}

/** A choice that a picked feat opened as a category of its own */
export interface NextChoice {
    key: string;
    label: string;
    done: boolean;
    open: () => void;
}
