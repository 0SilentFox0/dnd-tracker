'use client';

import {
    createContext,
    type ReactNode,
    useCallback,
    useContext,
    useMemo,
    useState,
} from 'react';

import { useUnsavedChangesGuard } from './useUnsavedChangesGuard';

interface KeptDraft {
    value: unknown;
    dirty: boolean;
}

interface DraftStore {
    drafts: Record<string, KeptDraft>;
    put: (key: string, next: (kept?: KeptDraft) => KeptDraft) => void;
}

function useDraftStore(): DraftStore {
    const [drafts, setDrafts] = useState<DraftStore['drafts']>({});

    useUnsavedChangesGuard(Object.values(drafts).some((d) => d.dirty));

    const put = useCallback<DraftStore['put']>(
        (key, next) => setDrafts((all) => ({ ...all, [key]: next(all[key]) })),
        []
    );

    return useMemo(() => ({ drafts, put }), [drafts, put]);
}

const KeptDraftsContext = createContext<DraftStore | null>(null);

/** Stands above the tabs: a hidden tab is unmounted, its draft and the question on leaving are not. */
export function KeptDraftsProvider({ children }: { children: ReactNode }) {
    return (
        <KeptDraftsContext.Provider value={useDraftStore()}>
            {children}
        </KeptDraftsContext.Provider>
    );
}

/** `useState` for an editor inside a tab; without a provider the draft lives as long as the editor. */
export function useKeptDraft<T>(
    key: string,
    initial: T,
    isDirty: (draft: T) => boolean
) {
    const own = useDraftStore();

    const { drafts, put } = useContext(KeptDraftsContext) ?? own;

    const valueOf = (kept?: KeptDraft) => (kept ? (kept.value as T) : initial);

    const set = (next: (prev: T) => T) =>
        put(key, (kept) => {
            const value = next(valueOf(kept));

            return { value, dirty: isDirty(value) };
        });

    return [valueOf(drafts[key]), set] as const;
}

/** Whether the nearest provider holds an unsaved draft under a key other than `except`. */
export function useHasKeptDrafts(except: string) {
    const drafts = useContext(KeptDraftsContext)?.drafts ?? {};

    return Object.entries(drafts).some(([k, d]) => k !== except && d.dirty);
}
