import { type RefObject, useEffect } from 'react';
import { useTranslations } from 'next-intl';

import type { PlanDraft } from './usePlanDraft';

import { useContentSave, useUnsavedChangesGuard } from '@/lib/hooks/common';
import { fieldFingerprint } from '@/lib/utils/content/edit-patch';
import type { PlanTrigger } from '@/types/battle-plan';

/** Asks whether the editor may close: true when nothing is lost or the user lets it go */
export type LeaveRef = RefObject<(() => Promise<boolean>) | null>;

export function usePlanSaving(
    draft: PlanDraft,
    send: (
        triggers: PlanTrigger[],
        base: Record<string, string>
    ) => Promise<PlanTrigger[] | undefined>,
    leaveRef?: LeaveRef
) {
    const t = useTranslations('battlePlan');

    const contentSave = useContentSave();

    const mayLeave = useUnsavedChangesGuard(draft.dirty);

    useEffect(() => {
        if (leaveRef) leaveRef.current = mayLeave;
    }, [leaveRef, mayLeave]);

    return async () => {
        draft.submit();

        try {
            await contentSave(
                {
                    triggers: draft.triggers,
                    _base: { triggers: fieldFingerprint(draft.over) },
                },
                async ({ triggers, _base }) => {
                    // theirs was chosen: there is nothing left to write
                    if (!triggers) return draft.drop();

                    const stored = await send(triggers, _base);

                    if (stored) draft.landed(stored);
                },
                undefined,
                () => t('editor.serverChanged')
            );
        } catch {
            // the editor shows the refusal from the state of the request
            draft.unsubmit();
        }
    };
}
