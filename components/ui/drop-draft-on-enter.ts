import type { KeyboardEvent } from 'react';

/** For a text the field cannot store: Enter shows the stored value first, only the next one submits the form */
export function dropDraftOnEnter(
    e: KeyboardEvent,
    setDraft: (draft: null) => void
) {
    if (e.key !== 'Enter') return;

    e.preventDefault();
    setDraft(null);
}
