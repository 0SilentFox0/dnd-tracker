'use client';

import { useState } from 'react';

import type { useLayoutDraft } from './useLayoutDraft';
import type { useLayoutSave } from './useLayoutSave';

import { useUnsavedChangesGuard } from '@/lib/hooks/common/confirm/useUnsavedChangesGuard';

/** Saves the draft, also when the page is left with changes */
export function useLayoutPersist<Id extends string>(
    draft: ReturnType<typeof useLayoutDraft<Id>>,
    save: ReturnType<typeof useLayoutSave<Id>>
) {
    const { unsaved } = draft;

    /** when this visit last saved */
    const [savedAt, setSavedAt] = useState<number | null>(null);

    const persist = async () => {
        if (!unsaved) return true;

        const saved = await save.run(unsaved.layout, unsaved.base);

        if (saved) setSavedAt(Date.now());

        return saved;
    };

    useUnsavedChangesGuard(
        !!unsaved,
        undefined,
        undefined,
        false,
        persist
    );

    return { persist, savedAt };
}
