import type { CharacterFormData } from '@/types/characters';
import type { QuizDef, QuizQuestion } from '@/types/quiz';

type V = CharacterFormData;

export interface QuizCaps {
    lineage: boolean;
    classes: boolean;
    archetype: boolean;
    backgrounds?: boolean;
    subrace?: boolean;
    alignments: boolean;
    /** The system has a board of combat picks; its step also takes the combat fields */
    combat?: boolean;
    skills?: boolean;
    /** The system has a board of the other picks */
    choices?: boolean;
}

const q = (
    id: string,
    kind: QuizQuestion<V>['kind'],
    extra: Partial<QuizQuestion<V>> = {}
): QuizQuestion<V> => ({ id, kind, ...extra });

const combatFields = q('combatFields', 'custom', {
    advanced: true,
    extra: true,
});

const hasClass = (v: V) =>
    !!v.basicInfo.class || (v.basicInfo.classes?.length ?? 0) > 0;

export const buildDefaultQuiz = (caps: QuizCaps): QuizDef<V> => ({
    steps: [
        {
            id: 'basics',
            questions: [
                q('name', 'name', {
                    required: true,
                    isFilled: (v) => v.basicInfo.name.trim().length > 0,
                }),
                ...(caps.lineage
                    ? [
                          q('race', 'tiles', {
                              required: true,
                              isFilled: (v) => !!v.basicInfo.race,
                          }),
                      ]
                    : []),
                ...(caps.classes
                    ? [
                          q('class', 'tiles', {
                              required: true,
                              isFilled: hasClass,
                          }),
                      ]
                    : []),
                ...(caps.backgrounds
                    ? [
                          q('background', 'select', {
                              half: true,
                              isFilled: (v) => !!v.choices?.backgroundId,
                          }),
                      ]
                    : []),
                q('controller', 'select', {
                    half: true,
                    required: true,
                    visible: ({ values }) => values.basicInfo.type === 'player',
                    isFilled: (v) => !!v.basicInfo.controlledBy,
                }),
                ...(caps.subrace
                    ? [
                          q('subrace', 'custom', {
                              extra: true,
                              isFilled: (v) => !!v.basicInfo.subrace,
                          }),
                      ]
                    : []),
                ...(caps.archetype
                    ? [
                          q('archetype', 'select', {
                              extra: true,
                              isFilled: (v) => !!v.basicInfo.archetype,
                          }),
                      ]
                    : []),
                ...(caps.alignments
                    ? [
                          q('alignment', 'select', {
                              extra: true,
                              advanced: true,
                              isFilled: (v) => !!v.basicInfo.alignment,
                          }),
                      ]
                    : []),
                q('details', 'custom', {
                    extra: true,
                    advanced: true,
                    isFilled: (v) => (v.basicInfo.level ?? 1) > 1,
                }),
            ],
        },
        ...(caps.combat !== false
            ? [
                  {
                      id: 'combat',
                      questions: [
                          q('combat', 'board'),
                          combatFields,
                      ],
                  },
              ]
            : []),
        {
            id: 'abilities',
            questions: [
                q('combatScores', 'custom'),
                ...(caps.combat === false ? [combatFields] : []),
                q('personalAbility', 'abilities', { extra: true }),
            ],
        },
        ...(caps.skills !== false
            ? [
                  {
                      id: 'skills',
                      questions: [
                          q('skills', 'skills', { advanced: true }),
                      ],
                  },
              ]
            : []),
        ...(caps.choices !== false
            ? [
                  {
                      id: 'choices',
                      questions: [q('choices', 'board')],
                  },
              ]
            : []),
    ],
});
