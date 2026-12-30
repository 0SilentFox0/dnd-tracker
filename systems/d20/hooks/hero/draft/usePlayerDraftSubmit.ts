import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { scoresOf } from './form-helpers';

import { createDraft, updateDraft } from '@/lib/api/systems-kit';
import { characterKeys, type StoryFields } from '@/lib/hooks/systems-kit';
import { choiceIssuesOf } from '@/systems/d20/hooks/hero/choice-issues';
import { pendingIssues } from '@/systems/d20/rules/choices/pending';
import { classSkillChoice } from '@/systems/d20/rules/choices/sources/class-skills';
import {
    draftChoicesState,
    stateDraftChoices,
} from '@/systems/d20/rules/choices/state';
import {
    countFeats,
    prunePicks,
    visitPicks,
} from '@/systems/d20/rules/choices/walk';
import type { ChoiceIssue } from '@/systems/d20/types/choices';
import type { ChoiceRefs } from '@/systems/d20/types/owners';
import type { DraftInput } from '@/types/characters';

type DraftSend = { refs?: ChoiceRefs; story?: StoryFields };

export interface PlayerDraftSubmitOptions {
    campaignId: string;
    characterId?: string;
    values: DraftInput;
    classBased: boolean;
}

/** The request of a draft: picks pruned to what the refs allow, the story as just settled */
function draftBody(
    values: DraftInput,
    { classBased, refs, story }: DraftSend & { classBased: boolean }
): DraftInput {
    const state =
        refs &&
        prunePicks(
            draftChoicesState(
                values.choices,
                classBased ? values.classId : undefined
            ),
            refs
        ).state;

    const sent = { ...values, ...story };

    return {
        ...sent,
        ...(state &&
            values.choices && { choices: stateDraftChoices(state) }),
        ...(state && {
            classSkills: classSkillChoice(state, refs, values.classSkills)
                .picked,
        }),
        alignment: values.alignment || undefined,
        background: sent.background || undefined,
        avatar: values.avatar,
    };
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
        mutationFn: ({ refs, story }: DraftSend) => {
            const body = draftBody(values, { classBased, refs, story });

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
    const run = (
        refs?: ChoiceRefs,
        complete = true,
        /** the story as settled by this very submit */
        story?: StoryFields
    ) => {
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
                      countFeats(visits, state, classMode, refs).keys()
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
        submitMutation.mutate({ refs, story });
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
