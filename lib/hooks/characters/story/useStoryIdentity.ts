import { useState } from 'react';

import type { StoryQuizView } from './useStoryQuiz';

import {
    resolveStoryIdentity,
    type StoryGoal,
} from '@/lib/utils/characters/story';

export interface StoryFields {
    background?: string;
    goals?: StoryGoal[];
}

const goalsText = (goals: StoryGoal[] = []) =>
    JSON.stringify(goals.map((g) => [g.kind, g.text]));

/** The biography and goals the answers write into the form that holds them */
export function useStoryIdentity<I extends StoryFields>({
    story,
    value,
    onChange,
    goalsMax,
}: {
    story: StoryQuizView;
    value: I;
    onChange(patch: StoryFields): void;
    goalsMax: number;
}) {
    const [applied, setApplied] = useState({
        answers: story.answers,
        goals: [] as string[],
    });

    const [written, setWritten] = useState('');

    const [typed, setTyped] = useState(false);

    const composed = story.compose();

    const background = value.background ?? '';

    // a biography the quiz did not write (saved, random, AI) is as good as typed
    const own = typed || (!!background && background !== written);

    return {
        values: value,
        set: (patch: StoryFields) => {
            if ('background' in patch) setTyped(true);

            onChange(patch);
        },
        quiz: {
            truncated: composed.truncated,
            canReplace:
                own &&
                !!composed.background &&
                composed.background !== background,
            replace: () => {
                setTyped(false);
                setWritten(composed.background);
                onChange({ background: composed.background });
            },
        },
        /** Returns the value to send: the form holds it only after the next render */
        apply: (): I => {
            if (applied.answers === story.answers) return value;

            const next = resolveStoryIdentity<I>({
                identity: value,
                composed,
                bgTouched: own,
                quizGoals: applied.goals,
                goalsMax,
            });

            const patch: StoryFields = {};

            if (next.identity.background !== value.background) {
                patch.background = next.identity.background;
                setWritten(patch.background ?? '');
            }

            if (goalsText(next.identity.goals) !== goalsText(value.goals))
                patch.goals = next.identity.goals;

            setApplied({ answers: story.answers, goals: next.quizGoals });

            if (Object.keys(patch).length) onChange(patch);

            return next.identity;
        },
    };
}

export type StoryIdentityView = ReturnType<
    typeof useStoryIdentity<StoryFields>
>;
