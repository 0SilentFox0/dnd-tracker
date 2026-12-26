import { useCallback } from 'react';
import { useTranslations } from 'next-intl';

import type { ConfirmOptions } from './confirm-context';
import { useConfirm } from './useConfirm';

/** `stay`: the window was closed without an answer, so nothing changes and the edits wait. */
export type ConflictChoice = 'mine' | 'theirs' | 'stay';

type Question = Pick<ConfirmOptions, 'title' | 'description'>;

/** The one question of a save refused because of a change made elsewhere: the subject says what, the answers are fixed. */
export function useConflictChoice(): (
    question: Question
) => Promise<ConflictChoice> {
    const confirm = useConfirm();

    const t = useTranslations('common.confirm');

    return useCallback(
        async (question) => {
            let theirs = false;

            const mine = await confirm({
                ...question,
                confirmLabel: t('mine'),
                cancelLabel: t('theirs'),
                onCancel: () => {
                    theirs = true;
                },
            });

            if (mine) return 'mine';

            return theirs ? 'theirs' : 'stay';
        },
        [confirm, t]
    );
}
