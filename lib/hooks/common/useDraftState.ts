import { useCallback, useState } from 'react';

export interface DraftState<T extends object> {
    draft: T;
    set: <K extends keyof T>(field: K, value: T[K]) => void;
    setDraft: (next: T) => void;
    reset: () => void;
    isDirty: boolean;
}

const same = (a: unknown, b: unknown) =>
    JSON.stringify(a) === JSON.stringify(b);

// resets the draft whenever `open` flips or `initial` changes by value
export function useDraftState<T extends object>(
    initial: T,
    open = true
): DraftState<T> {
    const key = `${open}:${JSON.stringify(initial)}`;

    const [prevKey, setPrevKey] = useState(key);

    const [draft, setDraft] = useState<T>(initial);

    if (key !== prevKey) {
        setPrevKey(key);
        setDraft(initial);
    }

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
        isDirty: !same(draft, initial),
    };
}
