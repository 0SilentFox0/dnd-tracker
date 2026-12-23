import type { DraftInput } from '@/types/characters';
import type { QuizDef, QuizQuestion } from '@/types/quiz';

export interface PlayerQuizStatus {
    classBased: boolean;
    hasArchetype: boolean;
    scoresValid: boolean;
    choiceIssues: number;
    showChoices: boolean;
    showSkills: boolean;
}

export interface PlayerQuizValues {
    draft: DraftInput;
    status: PlayerQuizStatus;
}

type V = PlayerQuizValues;

const q = (
    id: string,
    kind: QuizQuestion<V>['kind'],
    extra: Partial<QuizQuestion<V>> = {}
): QuizQuestion<V> => ({ id, titleKey: `${id}.title`, kind, ...extra });

export const buildPlayerQuiz = (): QuizDef<V> => ({
    steps: [
        {
            id: 'basics',
            titleKey: 'basics.title',
            questions: [
                q('name', 'name', {
                    screen: 'who',
                    required: true,
                    isFilled: (v) => v.draft.name.trim().length > 0,
                }),
                q('race', 'tiles', {
                    screen: 'who',
                    required: true,
                    isFilled: (v) => !!v.draft.race,
                }),
                q('class', 'tiles', {
                    screen: 'path',
                    required: true,
                    isFilled: (v) =>
                        v.status.classBased
                            ? !!v.draft.classId
                            : !!v.draft.class.trim(),
                }),
                q('archetype', 'select', {
                    screen: 'path',
                    visible: ({ values }) =>
                        values.status.hasArchetype && !values.status.classBased,
                    isFilled: (v) => !!v.draft.archetype,
                }),
                q('alignment', 'select', {
                    screen: 'alignment',
                    isFilled: (v) => !!v.draft.alignment,
                }),
            ],
        },
        {
            id: 'abilities',
            titleKey: 'abilities.title',
            questions: [
                q('scores', 'abilities', {
                    screen: 'scores',
                    required: true,
                    isFilled: (v) => v.status.scoresValid,
                }),
                q('skills', 'skills', {
                    screen: 'skills',
                    visible: ({ values }) => values.status.showSkills,
                }),
            ],
        },
        {
            id: 'choices',
            titleKey: 'choices.title',
            questions: [
                q('choices', 'choices', {
                    screen: 'main',
                    required: true,
                    visible: ({ values }) => values.status.showChoices,
                    isFilled: (v) => v.status.choiceIssues === 0,
                }),
            ],
        },
        {
            id: 'story',
            titleKey: 'story.title',
            questions: [
                q('portrait', 'custom', {
                    screen: 'portrait',
                    isFilled: (v) => !!v.draft.avatar,
                }),
                q('biography', 'custom', {
                    screen: 'story',
                    isFilled: (v) => !!v.draft.background?.trim(),
                }),
                q('goals', 'custom', {
                    screen: 'story',
                    visible: ({ values }) => (values.draft.goals?.length ?? 0) > 0,
                }),
            ],
        },
    ],
});
