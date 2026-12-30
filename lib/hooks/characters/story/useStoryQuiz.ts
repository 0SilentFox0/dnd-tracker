import { useCallback, useMemo, useState } from 'react';

import type { RollStep } from '@/lib/hooks/characters/play/useRollReveal';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import {
    APPEARANCE_QUESTIONS,
    composeStory,
    type RolledQuestionId,
    rollStory,
    STORY_BLOCKS,
    STORY_QUESTIONS,
    type StoryAnswers,
    type StoryQuestionId,
} from '@/lib/utils/characters/story';
import type { Rng } from '@/lib/utils/common/rng';

export type StoryRollKey = `story-${StoryQuestionId}`;

/** What `useRollReveal` gives, narrowed to the keys of the story */
export interface StoryReveal {
    rolling: boolean;
    settled: ReadonlySet<string>;
    display: Partial<Record<string, string | number>>;
    start(steps: RollStep<StoryRollKey>[]): void;
}

/** The looks a system can roll; without it the story asks nothing about them */
export interface StoryAppearance {
    /** A new value drops the answers about the looks */
    key: string;
    text(id: StoryQuestionId): string | undefined;
}

const isRolled = (id: StoryQuestionId): id is RolledQuestionId =>
    (STORY_QUESTIONS as readonly string[]).includes(id);

const withoutAppearance = (answers: StoryAnswers): StoryAnswers =>
    Object.fromEntries(
        Object.entries(answers).filter(
            ([id]) =>
                !(APPEARANCE_QUESTIONS as readonly string[]).includes(id)
        )
    );

export function useStoryQuiz({
    rng,
    appearance,
    reveal,
}: {
    rng: Rng;
    appearance?: StoryAppearance;
    reveal?: StoryReveal;
}) {
    const t = useTranslator('heroStory');

    const [answers, setAnswers] = useState<StoryAnswers>({});

    const blocks = useMemo(
        () =>
            appearance
                ? STORY_BLOCKS
                : STORY_BLOCKS.filter((b) => b.id !== 'appearance'),
        [appearance]
    );

    const appearanceKey = appearance?.key ?? '';

    const [seenKey, setSeenKey] = useState(appearanceKey);

    if (seenKey !== appearanceKey) {
        setSeenKey(appearanceKey);
        setAnswers(withoutAppearance);
    }

    const textFor = useCallback(
        (id: StoryQuestionId) =>
            isRolled(id) ? t(rollStory(id, rng)) : appearance?.text(id),
        [t, rng, appearance]
    );

    const set = useCallback(
        (id: StoryQuestionId, text: string) =>
            setAnswers((prev) => ({ ...prev, [id]: text })),
        []
    );

    const run = useCallback(
        (ids: StoryQuestionId[]) => {
            const rolled = ids.flatMap((id) => {
                const final = textFor(id);

                return final === undefined ? [] : [{ id, final }];
            });

            if (!rolled.length) return;

            setAnswers((prev) => ({
                ...prev,
                ...Object.fromEntries(rolled.map((r) => [r.id, r.final])),
            }));
            reveal?.start(
                rolled.map(({ id, final }) => ({
                    key: `story-${id}`,
                    pool: () => textFor(id) ?? final,
                    final,
                }))
            );
        },
        [textFor, reveal]
    );

    const roll = useCallback((id: StoryQuestionId) => run([id]), [run]);

    const rollAll = useCallback(
        () =>
            run(
                blocks
                    .flatMap((b) => b.questions)
                    .filter((id) => !answers[id]?.trim())
            ),
        [run, blocks, answers]
    );

    const compose = useCallback(() => {
        const visible = new Set<string>(blocks.flatMap((b) => b.questions));

        return composeStory(
            Object.fromEntries(
                Object.entries(answers).filter(([id]) => visible.has(id))
            ),
            (id, answer) => t(`sentences.${id}`, { answer })
        );
    }, [answers, blocks, t]);

    /** The answer as the field shows it: the dice may still spin over it */
    const shown = (id: StoryQuestionId): string => {
        const key = `story-${id}`;

        const spinning = reveal?.rolling && !reveal.settled.has(key);

        return String(
            (spinning ? reveal.display[key] : undefined) ?? answers[id] ?? ''
        );
    };

    return {
        answers,
        answered: Object.values(answers).some((a) => a.trim()),
        set,
        roll,
        rollAll,
        blocks,
        compose,
        shown,
    };
}

export type StoryQuizView = ReturnType<typeof useStoryQuiz>;
