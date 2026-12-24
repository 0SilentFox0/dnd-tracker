import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { choiceIssuesOf } from '@/lib/hooks/characters/choice-issues';
import { scoresOf } from './draft-form-helpers';
import { characterKeys } from '@/lib/hooks/characters/keys';

import { createDraft, updateDraft } from '@/lib/api/characters';
import { classSkillChoice } from '@/systems/d20/rules/choices/class-skills';
import type { ChoiceRefs } from '@/lib/utils/characters/choices/owners';
import { pendingIssues } from '@/lib/utils/characters/choices/pending';
import {
    draftChoicesState,
    stateDraftChoices,
} from '@/lib/utils/characters/choices/picks';
import {
    countFeats,
    prunePicks,
    visitPicks,
} from '@/systems/d20/rules/choices/walk';
import type { DraftInput } from '@/types/characters';
import type { ChoiceIssue } from '@/types/choices';

export interface PlayerDraftSubmitOptions {
    campaignId: string;
    characterId?: string;
    values: DraftInput;
    classBased: boolean;
}

export function usePlayerDraftSubmit({
    campaignId,
    characterId,
    values,
    classBased,
}: PlayerDraftSubmitOptions) {
    const t = useTranslations('characters.draft');

    const tc = useTranslations('choices');

    const queryClient = useQueryClient();

    const incompleteText = (issue: ChoiceIssue) =>
        tc('validation.incomplete', {
            detail: String(issue.params?.detail ?? ''),
        });

    const submitMutation = useMutation({
        mutationFn: (refs?: ChoiceRefs) => {
            const state =
                refs &&
                prunePicks(
                    draftChoicesState(
                        values.choices,
                        classBased ? values.classId : undefined
                    ),
                    refs
                ).state;

            const body: DraftInput = {
                ...values,
                ...(state &&
                    values.choices && { choices: stateDraftChoices(state) }),
                ...(state && {
                    classSkills: classSkillChoice(
                        state,
                        refs,
                        values.classSkills
                    ).picked,
                }),
                alignment: values.alignment || undefined,
                background: values.background || undefined,
                avatar: values.avatar,
            };

            return characterId
                ? updateDraft(campaignId, characterId, body)
                : createDraft(campaignId, body);
        },
        onError: (e) => {
            setChoiceIssues(
                choiceIssuesOf(e).map((i) =>
                    i.code === 'CHOICE_INCOMPLETE'
                        ? { ...i, message: incompleteText(i) }
                        : i
                )
            );
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({
                queryKey: characterKeys.sheet(campaignId),
            });
        },
    });

    const [validationError, setValidationError] = useState<string | null>(null);

    const [choiceIssues, setChoiceIssues] = useState<ChoiceIssue[]>([]);

    /** an incomplete quiz only gets its open choices marked, nothing is sent */
    const run = (refs?: ChoiceRefs, complete = true) => {
        if (!values.race) {
            setValidationError(t('raceRequired'));

            return;
        }

        const classMode = classBased && !!values.classId;

        const state = draftChoicesState(
            values.choices,
            classBased ? values.classId : undefined
        );

        const visits = refs
            ? visitPicks(state, refs, { level: 1, classMode })
            : [];

        const issues = refs
            ? pendingIssues(visits, {
                  ...refs,
                  hero: { totalLevel: 1, scores: scoresOf(values) },
                  takenFeatIds: new Set(
                      countFeats(visits, state, classMode).keys()
                  ),
              })
            : [];

        setChoiceIssues(
            issues.map((issue) => ({
                ...issue,
                message: incompleteText(issue),
            }))
        );

        if (issues.length > 0 || !complete) {
            setValidationError(t('choicesIncomplete'));

            return;
        }

        setValidationError(null);
        submitMutation.mutate(refs);
    };

    const clearIssues = () => {
        setChoiceIssues([]);
        setValidationError(null);
    };

    return {
        run,
        clearIssues,
        choiceIssues,
        isPending: submitMutation.isPending,
        isSuccess: submitMutation.isSuccess,
        error:
            validationError ??
            (submitMutation.error instanceof Error
                ? submitMutation.error.message
                : null),
    };
}
