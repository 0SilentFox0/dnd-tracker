import type { CharacterFormData } from '@/types/characters';
import type { QuizDef, QuizQuestion } from '@/types/quiz';

type V = CharacterFormData;

export interface QuizCaps {
    lineage: boolean;
    classes: boolean;
    archetype: boolean;
    alignments: boolean;
    combat?: boolean;
    skills?: boolean;
    choices?: boolean;
}

const q = (
    id: string,
    kind: QuizQuestion<V>['kind'],
    extra: Partial<QuizQuestion<V>> = {}
): QuizQuestion<V> => ({ id, titleKey: `${id}.title`, kind, ...extra });

const hasClass = (v: V) =>
    !!v.basicInfo.class || (v.basicInfo.classes?.length ?? 0) > 0;

export const buildDefaultQuiz = (caps: QuizCaps): QuizDef<V> => ({
    steps: [
        {
            id: 'basics',
            titleKey: 'basics.title',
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
                ...(caps.archetype
                    ? [
                          q('archetype', 'select', {
                              required: !caps.classes,
                              isFilled: (v) => !!v.basicInfo.archetype,
                          }),
                      ]
                    : []),
                ...(caps.alignments
                    ? [
                          q('alignment', 'select', {
                              advanced: true,
                              isFilled: (v) => !!v.basicInfo.alignment,
                          }),
                      ]
                    : []),
                q('controller', 'select', {
                    required: true,
                    visible: ({ values }) => values.basicInfo.type === 'player',
                    isFilled: (v) => !!v.basicInfo.controlledBy,
                }),
                q('background', 'select', {
                    isFilled: (v) => !!v.basicInfo.background,
                }),
                q('details', 'custom', { advanced: true }),
                q('dmDetails', 'custom', { advanced: true, dmOnly: true }),
            ],
        },
        ...(caps.combat !== false
            ? [
                  {
                      id: 'combat',
                      titleKey: 'combat.title',
                      questions: [q('combatFields', 'custom', { advanced: true })],
                  },
              ]
            : []),
        {
            id: 'abilities',
            titleKey: 'abilities.title',
            questions: [
                q('scores', 'abilities', { required: true }),
                ...(caps.skills !== false
                    ? [q('skills', 'skills', { advanced: true })]
                    : []),
            ],
        },
        ...(caps.choices !== false
            ? [
                  {
                      id: 'choices',
                      titleKey: 'choices.title',
                      questions: [q('choices', 'choices')],
                  },
              ]
            : []),
    ],
});
