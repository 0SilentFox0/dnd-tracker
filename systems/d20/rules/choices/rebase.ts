import { rebase } from '@/lib/utils/common/records/rebase';
import type { ChoicesState } from '@/systems/d20/types/choices';

const byClass = ({ classes, ...rest }: ChoicesState) => ({
    ...rest,
    classes: Object.fromEntries(classes.map((e) => [e.classId, e])),
});

/** Unsaved picks (`from` to `data`) over the hero as it is now: a level-up may have come in between. */
export function rebaseChoices(
    { from, data }: { from: ChoicesState; data: ChoicesState },
    now: ChoicesState
): ChoicesState {
    const merged = rebase(byClass(from), byClass(data), byClass(now));

    return {
        ...merged,
        classes: now.classes.map((e) => merged.classes[e.classId] ?? e),
    };
}
