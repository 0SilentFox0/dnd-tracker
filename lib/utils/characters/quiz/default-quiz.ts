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
    dmDetails?: boolean;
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
                    screen: 'who',
                    required: true,
                    isFilled: (v) => v.basicInfo.name.trim().length > 0,
                }),
                ...(caps.lineage
                    ? [
                          q('race', 'tiles', {
                              screen: 'who',
                              required: true,
                              isFilled: (v) => !!v.basicInfo.race,
                          }),
                      ]
                    : []),
                ...(caps.classes
                    ? [
                          q('class', 'tiles', {
                              screen: 'path',
                              required: true,
                              isFilled: hasClass,
                          }),
                      ]
                    : []),
                ...(caps.archetype
                    ? [
                          q('archetype', 'select', {
                              screen: 'path',
                              required: !caps.classes,
                              isFilled: (v) => !!v.basicInfo.archetype,
                          }),
                      ]
                    : []),
                ...(caps.alignments
                    ? [
                          q('alignment', 'select', {
                              screen: 'alignment',
                              advanced: true,
                              isFilled: (v) => !!v.basicInfo.alignment,
                          }),
                      ]
                    : []),
                q('controller', 'select', {
                    screen: 'who',
                    required: true,
                    visible: ({ values }) => values.basicInfo.type === 'player',
                    isFilled: (v) => !!v.basicInfo.controlledBy,
                }),
                q('background', 'select', {
                    screen: 'path',
                    isFilled: (v) => !!v.basicInfo.background,
                }),
                q('details', 'custom', { advanced: true, screen: 'details' }),
                ...(caps.dmDetails !== false
                    ? [
                          q('dmDetails', 'custom', {
                              advanced: true,
                              dmOnly: true,
                              screen: 'dmDetails',
                          }),
                      ]
                    : []),
            ],
        },
        ...(caps.combat !== false
            ? [
                  {
                      id: 'combat',
                      titleKey: 'combat.title',
                      questions: [
                          q('combatScores', 'custom', {
                              advanced: true,
                              screen: 'core',
                          }),
                          q('combatFields', 'custom', {
                              advanced: true,
                              screen: 'combat',
                          }),
                      ],
                  },
              ]
            : []),
        {
            id: 'abilities',
            titleKey: 'abilities.title',
            questions: [
                q('scores', 'abilities', { required: true, screen: 'scores' }),
                ...(caps.skills !== false
                    ? [
                          q('saves', 'skills', {
                              advanced: true,
                              screen: 'saves',
                          }),
                          q('skills', 'skills', {
                              advanced: true,
                              screen: 'skills',
                          }),
                      ]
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
