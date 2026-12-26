'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { loadStateOf } from './load-state';

import { useConfirm } from '@/lib/hooks/common/confirm/useConfirm';
import { useNotify } from '@/lib/hooks/common/confirm/useNotify';
import { useLeavingIds } from '@/lib/hooks/common/motion/useLeavingIds';
import { errorMessage } from '@/lib/utils/common/error-message';

interface LibraryListTexts {
    confirmDelete: string;
    deleteError: string;
    createError: string;
}

interface LibraryMutation<TVars> {
    mutate: (
        vars: TVars,
        options: { onSuccess?: () => void; onError?: (error: Error) => void }
    ) => void;
}

interface UseLibraryListArgs<T, TCreate> {
    query: {
        data: T[] | undefined;
        isLoading: boolean;
        isError?: boolean;
        error?: Error | null;
        refetch?: () => unknown;
    };
    create: LibraryMutation<TCreate>;
    remove: LibraryMutation<string>;
    texts: LibraryListTexts;
}

const NO_ITEMS: never[] = [];

export function useLibraryList<T, TCreate>({
    query,
    create,
    remove,
    texts,
}: UseLibraryListArgs<T, TCreate>) {
    const t = useTranslations('common');

    const confirm = useConfirm();

    const notify = useNotify();

    const [createOpen, setCreateOpen] = useState(false);

    const leaving = useLeavingIds();

    return {
        leavingIds: leaving.ids,
        items: query.data ?? (NO_ITEMS as T[]),
        ...loadStateOf(query),
        createDialog: { open: createOpen, setOpen: setCreateOpen },
        create: (data: TCreate) =>
            create.mutate(data, {
                onSuccess: () => setCreateOpen(false),
                onError: (error) =>
                    void notify(errorMessage(error, texts.createError)),
            }),
        remove: async (id: string, title?: string) => {
            if (
                !(await confirm({
                    title: title ?? texts.confirmDelete,
                    confirmLabel: t('actions.delete'),
                    destructive: true,
                }))
            )
                return;

            leaving.leave(id);
            remove.mutate(id, {
                onError: (error) => {
                    leaving.restore(id);
                    void notify(errorMessage(error, texts.deleteError));
                },
            });
        },
    };
}
