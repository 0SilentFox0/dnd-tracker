'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';

import { useConflictChoice } from './useConflictChoice';

import { ApiError } from '@/lib/api/client';
import {
    type EditBase,
    type EditPatch,
    type FieldGroups,
    overStored,
    withoutFields,
} from '@/lib/utils/content/edit-patch';

interface Issue {
    path: string[];
    /** fingerprint of the stored value: only the issues of a content conflict carry it */
    current?: string;
    pathLabel?: string;
}

type Conflict = Issue & { current: string };

function conflictOf(error: unknown): Conflict[] | null {
    if (!(error instanceof ApiError) || error.status !== 409) return null;

    const { issues } = (error.body ?? {}) as { issues?: Issue[] };

    return issues?.length && issues.every((i) => typeof i.current === 'string')
        ? (issues as Conflict[])
        : null;
}

export const isContentConflict = (error: unknown) => !!conflictOf(error);

/**
 * Saves an edit of saved content. A field changed elsewhere meanwhile is put to the user: keep mine, or keep theirs
 * and save the rest. Resolves null when the window was closed without an answer and nothing was written.
 */
export function useContentSave() {
    const choose = useConflictChoice();

    const t = useTranslations('common.confirm');

    return useCallback(
        async <P extends EditPatch, R>(
            patch: P,
            send: (body: P) => Promise<R>,
            groups?: FieldGroups
        ): Promise<{ saved: R } | null> => {
            let body = patch;

            for (;;) {
                try {
                    return { saved: await send(body) };
                } catch (error) {
                    const issues = conflictOf(error);

                    if (!issues) throw error;

                    const stale: EditBase = Object.fromEntries(
                        issues.map((i) => [i.path[0], i.current])
                    );

                    const fields = issues
                        .map((i) => i.pathLabel ?? i.path[0])
                        .join(', ');

                    // the server words the question: client catalogs carry the two answers only
                    const choice = await choose({
                        title: ((error as ApiError).body as { error: string })
                            .error,
                        description: fields,
                        confirmLabel: t('mine'),
                        cancelLabel: t('theirs'),
                    });

                    if (choice === 'stay') return null;

                    body =
                        choice === 'mine'
                            ? overStored(body, stale)
                            : withoutFields(body, Object.keys(stale), groups);
                }
            }
        },
        [choose, t]
    );
}
