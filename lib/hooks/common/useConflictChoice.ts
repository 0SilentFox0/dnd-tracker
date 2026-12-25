import { useCallback } from 'react';

import type { ConfirmOptions } from './confirm-context';
import { useConfirm } from './useConfirm';

/** `stay`: the window was closed without an answer, so nothing changes and the edits wait. */
export type ConflictChoice = 'mine' | 'theirs' | 'stay';

type Question = Pick<ConfirmOptions, 'title' | 'description' | 'confirmLabel' | 'cancelLabel'>;

export function useConflictChoice(): (question: Question) => Promise<ConflictChoice> {
    const confirm = useConfirm();

    return useCallback(
        async (question) => {
            let theirs = false;

            const mine = await confirm({
                ...question,
                onCancel: () => {
                    theirs = true;
                },
            });

            if (mine) return 'mine';

            return theirs ? 'theirs' : 'stay';
        },
        [confirm]
    );
}
