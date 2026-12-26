import {
    withStepPicks,
    type WizardStep,
} from '@/systems/d20/rules/choices/wizard';
import type { ChoicesBody, ChoicesState } from '@/systems/d20/types/choices';

/** The state with the first option of the first option step picked: a change pruning keeps */
export function withAnOption(data: ChoicesState, steps: WizardStep[]) {
    const step = steps.find((s) => s.choice?.kind === 'option')!;

    const choice = step.choice as { options: { id: string }[] };

    return withStepPicks(data, step, [{ id: choice.options[0].id }]);
}

/** A save mock that keeps the hero as the server would: the sent fields over the stored ones */
export function storedHero(initial: ChoicesState) {
    let stored = initial;

    return async ({
        _base,
        classChoices,
        classSubclasses,
        ...sent
    }: ChoicesBody) => {
        stored = {
            ...stored,
            ...sent,
            classes: stored.classes.map((e) => ({
                ...e,
                ...(classChoices?.[e.classId] && {
                    choices: classChoices[e.classId],
                }),
                ...(classSubclasses?.[e.classId] && {
                    subclassId: classSubclasses[e.classId],
                }),
            })),
        };

        return stored;
    };
}
