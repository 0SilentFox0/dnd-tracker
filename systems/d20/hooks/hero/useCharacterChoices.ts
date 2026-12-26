'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { CHOICE_GROUPS, type choicesPatch } from './choices-patch';

import { ApiError } from '@/lib/api/systems-kit';
import { useContentSave, useCrudMutation } from '@/lib/hooks/common';
import { levelUpInvalidateKeys } from '@/lib/hooks/systems-kit';
import { putCharacterChoices } from '@/systems/d20/api/choices';
import type { ChoiceIssue, ChoicesBody } from '@/systems/d20/types/choices';
import type { Character } from '@/types/characters';

const issuesOf = (e: unknown): ChoiceIssue[] => {
    const issues =
        e instanceof ApiError
            ? (e.body as { issues?: unknown } | undefined)?.issues
            : undefined;

    return Array.isArray(issues) ? (issues as ChoiceIssue[]) : [];
};

/** issues are already shown next to their pickers, so the banner carries only the headline, not the merged details */
export const choiceSaveError = (e: unknown, fallback: string): string => {
    if (!(e instanceof ApiError))
        return e instanceof Error ? e.message : fallback;

    const { error, issues } = (e.body ?? {}) as {
        error?: unknown;
        issues?: unknown;
    };

    return Array.isArray(issues) &&
        issues.length > 0 &&
        typeof error === 'string'
        ? error
        : e.message;
};

export function useCharacterChoices({
    campaignId,
    characterId,
    onSaved,
}: {
    campaignId: string;
    characterId: string;
    onSaved?: (updated: Character) => void;
}) {
    const t = useTranslations('characterProfile.choices');

    const [error, setError] = useState<string | null>(null);

    const [issues, setIssues] = useState<ChoiceIssue[]>([]);

    const mutation = useCrudMutation({
        mutationFn: (body: ChoicesBody) =>
            putCharacterChoices(campaignId, characterId, body),
        invalidateKeys: levelUpInvalidateKeys(campaignId),
    });

    const saveContent = useContentSave();

    const clear = () => {
        setError(null);
        setIssues([]);
    };

    /** Null: nothing was written and the picks wait */
    const save = async (patch: ReturnType<typeof choicesPatch>) => {
        clear();

        try {
            const done = await saveContent(
                patch,
                (body) => mutation.mutateAsync(body),
                CHOICE_GROUPS
            );

            if (!done) return null;

            onSaved?.(done.saved);

            return done.saved;
        } catch (e) {
            setError(choiceSaveError(e, t('saveFailed')));
            setIssues(issuesOf(e));

            return null;
        }
    };

    return { save, isPending: mutation.isPending, error, issues, clear };
}
