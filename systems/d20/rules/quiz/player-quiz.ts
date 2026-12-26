import type { DraftInput } from '@/types/characters';
import type { QuizDef, QuizQuestion } from '@/types/characters/quiz';

export interface PlayerQuizStatus {
    classBased: boolean;
    hasArchetype: boolean;
    hasBackgrounds: boolean;
    scoresValid: boolean;
    combatReady: boolean;
    skillsReady: boolean;
    choicesReady: boolean;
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
): QuizQuestion<V> => ({ id, kind, ...extra });

export interface PlayerQuizCaps {
    picksSkills: boolean;
    lineage: boolean;
    alignments: boolean;
}

export const buildPlayerQuiz = ({
    picksSkills,
    lineage,
    alignments,
}: PlayerQuizCaps): QuizDef<V> => ({
    steps: [
        {
            id: 'basics',
            questions: [
                q('name', 'name', {
                    required: true,
                    isFilled: (v) => v.draft.name.trim().length > 0,
                }),
                ...(lineage
                    ? [
                          q('race', 'tiles', {
                              required: true,
                              isFilled: (v) => !!v.draft.race,
                          }),
                      ]
                    : []),
                q('class', 'tiles', {
                    required: true,
                    isFilled: (v) =>
                        v.status.classBased
                            ? !!v.draft.classId
                            : !!v.draft.class.trim(),
                }),
                q('background', 'select', {
                    half: true,
                    visible: ({ values }) => values.status.hasBackgrounds,
                    isFilled: (v) => !!v.draft.choices?.backgroundId,
                }),
                q('archetype', 'select', {
                    extra: true,
                    visible: ({ values }) =>
                        values.status.hasArchetype && !values.status.classBased,
                    isFilled: (v) => !!v.draft.archetype,
                }),
                ...(alignments
                    ? [
                          q('alignment', 'select', {
                              extra: true,
                              isFilled: (v) => !!v.draft.alignment,
                          }),
                      ]
                    : []),
            ],
        },
        {
            id: 'combat',
            questions: [
                q('combat', 'board', {
                    required: true,
                    isFilled: (v) => v.status.combatReady,
                }),
            ],
        },
        {
            id: 'abilities',
            questions: [
                q('scores', 'abilities', {
                    required: true,
                    isFilled: (v) => v.status.scoresValid,
                }),
            ],
        },
        {
            id: 'skills',
            questions: [
                q('skills', 'skills', {
                    required: true,
                    hintKey: picksSkills ? 'skills.pickHint' : null,
                    isFilled: (v) => v.status.skillsReady,
                }),
            ],
        },
        {
            id: 'choices',
            questions: [
                q('choices', 'board', {
                    required: true,
                    isFilled: (v) => v.status.choicesReady,
                }),
            ],
        },
        {
            id: 'story',
            questions: [
                q('biography', 'custom', {
                    isFilled: (v) => !!v.draft.background?.trim(),
                }),
                q('goals', 'custom', {
                    visible: ({ values }) => (values.draft.goals?.length ?? 0) > 0,
                }),
            ],
        },
    ],
});
