import { useCallback, useState } from 'react';

import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';

export interface DraftState<T extends object> {
    draft: T;
    set: <K extends keyof T>(field: K, value: T[K]) => void;
    setDraft: (next: T) => void;
    reset: () => void;
    isDirty: boolean;
}

export function useDraftState<T extends object>(initial: T): DraftState<T> {
    const [draft, setDraft] = useState<T>(initial);

    const set = useCallback(
        <K extends keyof T>(field: K, value: T[K]) =>
            setDraft((d) => ({ ...d, [field]: value })),
        []
    );

    return {
        draft,
        set,
        setDraft,
        reset: () => setDraft(initial),
        isDirty: !jsonEqual(draft, initial),
    };
}
