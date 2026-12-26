'use client';

import { useCharacterGoals } from './useCharacterGoals';

import {
    GOAL_TEXT_MAX,
    GOAL_TITLE_MAX,
    GoalAuthor,
    GoalStatus,
} from '@/lib/constants/characters';
import { useKeptDraft } from '@/lib/hooks/common';
import { nextGoalStatus, sortGoalsByStatus } from '@/lib/utils/characters/goals';
import { shortId } from '@/lib/utils/common/short-id';
import type { CharacterSheet } from '@/types/characters/sheet';
import type { CharacterGoal } from '@/types/characters/state';

export const GOAL_DRAFT = 'goal';

export interface GoalDraft {
    id: string | null;
    title: string;
    text: string;
}

function readDraft(draft: GoalDraft | null) {
    const title = draft?.title.trim().slice(0, GOAL_TITLE_MAX) ?? '';

    const text = draft?.text.trim().slice(0, GOAL_TEXT_MAX) ?? '';

    return text ? { text, title: title || undefined } : { text: title };
}

function isEdited(draft: GoalDraft | null, goals: CharacterGoal[]) {
    const { text, title } = readDraft(draft);

    const stored = goals.find((g) => g.id === draft?.id);

    return (
        !!text &&
        (text !== stored?.text || title !== (stored.title || undefined))
    );
}

/** Goals are stored apart from the hero form; `flush` stores a goal that is typed but not confirmed. */
export function useGoalEditor({
    campaignId,
    characterId,
    sheet,
}: {
    campaignId: string;
    characterId: string;
    sheet: CharacterSheet;
}) {
    const { save, isPending } = useCharacterGoals(campaignId, characterId);

    const all = sheet.story.goals;

    const [draft, keep] = useKeptDraft<GoalDraft | null>(
        GOAL_DRAFT,
        null,
        (d) => isEdited(d, all)
    );

    const setDraft = (next: GoalDraft | null) => keep(() => next);

    const { isDM } = sheet.viewer;

    const { text, title } = readDraft(draft);

    const edited = all.find((g) => g.id === draft?.id);

    const dirty = isEdited(draft, all);

    const send = (next: CharacterGoal[]) =>
        isDM
            ? save(
                  next,
                  all.map((g) => g.id)
              )
            : save(next.filter((g) => g.author === GoalAuthor.PLAYER));

    const commit = async () => {
        if (!text) return false;

        const next = edited
            ? all.map((g) => (g.id === edited.id ? { ...g, text, title } : g))
            : [
                  ...all,
                  {
                      id: shortId(),
                      text,
                      ...(title && { title }),
                      status: GoalStatus.ACTIVE,
                      author: isDM ? GoalAuthor.DM : GoalAuthor.PLAYER,
                  },
              ];

        const stored = await send(next);

        if (stored) setDraft(null);

        return stored;
    };

    return {
        goals: sortGoalsByStatus(all),
        draft,
        setDraft,
        dirty,
        isPending,
        canCommit: !!text,
        commit,
        flush: async () => !dirty || commit(),
        cycle: (goal: CharacterGoal) =>
            send(
                all.map((g) =>
                    g.id === goal.id
                        ? { ...g, status: nextGoalStatus(g.status) }
                        : g
                )
            ),
        remove: (goal: CharacterGoal) =>
            send(all.filter((g) => g.id !== goal.id)),
    };
}

export type GoalEditor = ReturnType<typeof useGoalEditor>;
