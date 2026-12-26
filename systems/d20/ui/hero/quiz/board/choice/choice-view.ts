import type { PickerContext } from '@/systems/d20/rules/choices/options/pick-rows';
import type { Choice } from '@/systems/d20/types/choices';
import type { ChoicePick } from '@/types/characters/picks';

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
