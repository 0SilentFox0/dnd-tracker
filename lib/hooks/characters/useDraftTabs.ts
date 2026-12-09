'use client';

import { useState } from 'react';

import {
    type DraftErrorFlags,
    type DraftTabAvailability,
    type DraftTabErrors,
    draftTabErrors,
    type DraftTabId,
    draftTabIds,
    firstErrorTab,
    nextDraftTab,
} from '@/lib/utils/characters/draft-tabs';

interface UseDraftTabsInput {
    available: DraftTabAvailability;
    flags: DraftErrorFlags;
    submit: { error: string | null; issues: unknown };
}

export function useDraftTabs({
    available,
    flags,
    submit,
}: UseDraftTabsInput) {
    const ids = draftTabIds(available);

    const [picked, setTab] = useState<DraftTabId>('basic');

    const tab = ids.includes(picked) ? picked : ids[0];

    const errors: DraftTabErrors = draftTabErrors(flags);

    const nextId = nextDraftTab(ids, tab);

    const first = firstErrorTab(ids, errors);

    const [seen, setSeen] = useState(submit);

    if (seen.error !== submit.error || seen.issues !== submit.issues) {
        setSeen({ error: submit.error, issues: submit.issues });

        if (submit.error && first) setTab(first);
    }

    return {
        ids,
        tab,
        setTab,
        errors,
        next: nextId ? () => setTab(nextId) : null,
    };
}
