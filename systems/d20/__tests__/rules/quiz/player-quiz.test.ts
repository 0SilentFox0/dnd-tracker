import { describe, expect, it } from 'vitest';

import {
    missingRequired,
    visibleExtras,
    visibleQuestions,
    visibleSteps,
} from '@/lib/utils/characters/quiz/steps';
import {
    buildPlayerQuiz,
    type PlayerQuizStatus,
    type PlayerQuizValues,
} from '@/systems/d20/rules/quiz/player-quiz';
import type { DraftInput } from '@/types/characters';
import type { QuizContext, QuizMode } from '@/types/characters/quiz';

const CAPS = { picksSkills: true, lineage: true, alignments: true };

const def = buildPlayerQuiz(CAPS);

const vals = (
    draft: Partial<DraftInput> = {},
    status: Partial<PlayerQuizStatus> = {}
): PlayerQuizValues => ({
    draft: {
        name: 'A',
        race: 'Elf',
        class: 'Mage',
        classId: 'c1',
        archetype: 'warrior',
        method: 'standard',
        strength: 10,
        dexterity: 10,
        constitution: 10,
        intelligence: 10,
        wisdom: 10,
        charisma: 10,
        ...draft,
    } as DraftInput,
    status: {
        classBased: true,
        hasArchetype: true,
        hasBackgrounds: true,
        scoresValid: true,
        combatReady: true,
        skillsReady: true,
        choicesReady: true,
        ...status,
    },
});

const ctx = (
    values: PlayerQuizValues,
    mode: QuizMode = 'quick'
): QuizContext<PlayerQuizValues> => ({ mode, role: 'player', values });

describe('buildPlayerQuiz', () => {
    it('keeps the same six steps whatever the race or class', () => {
        const ids = (v: PlayerQuizValues) =>
            visibleSteps(def, ctx(v)).map((s) => s.id);

        const all = [
            'basics',
            'combat',
            'abilities',
            'skills',
            'choices',
            'story',
        ];

        expect(ids(vals())).toEqual(all);
        expect(
            ids(vals({ race: '', classId: undefined }, { classBased: false }))
        ).toEqual(all);
    });

    it('asks one story question, with no portrait question', () => {
        expect(
            visibleQuestions(def.steps[5], ctx(vals())).map((x) => x.id)
        ).toEqual(['story']);
    });

    it('counts the story as told with a biography or goals', () => {
        const told = (v: PlayerQuizValues) =>
            def.steps[5].questions[0].isFilled?.(v);

        expect(told(vals({ background: '' }))).toBe(false);
        expect(told(vals({ background: 'B' }))).toBe(true);
        expect(
            told(
                vals({
                    background: '',
                    goals: [{ text: 'g', kind: 'personal' }] as never,
                })
            )
        ).toBe(true);
    });

    it('has nothing missing for a filled draft, and story is never required', () => {
        expect(missingRequired(def, ctx(vals()))).toEqual([]);
        expect(
            missingRequired(
                def,
                ctx(vals({ avatar: undefined, background: '' }))
            )
        ).toEqual([]);
    });

    it('requires a class in class mode and free text otherwise', () => {
        const expected = [{ stepId: 'basics', questionId: 'class' }];

        expect(
            missingRequired(def, ctx(vals({ classId: undefined })))
        ).toEqual(expected);
        expect(
            missingRequired(
                def,
                ctx(vals({ class: '  ' }, { classBased: false }))
            )
        ).toEqual(expected);
    });

    it('asks neither race nor alignment when the system has none', () => {
        const plain = buildPlayerQuiz({
            ...CAPS,
            lineage: false,
            alignments: false,
        });

        const list = (quiz: typeof def) =>
            visibleQuestions(quiz.steps[0], ctx(vals())).map((x) => x.id);

        expect(list(def)).toEqual(expect.arrayContaining(['race', 'alignment']));
        expect(list(plain)).not.toContain('race');
        expect(list(plain)).not.toContain('alignment');
        expect(missingRequired(plain, ctx(vals({ race: '' })))).toEqual([]);
    });

    it('hides archetype in class mode or without the column', () => {
        const ids = (v: PlayerQuizValues) =>
            visibleExtras(def.steps[0], ctx(v)).map((x) => x.question.id);

        expect(ids(vals())).not.toContain('archetype');
        expect(ids(vals({}, { classBased: false }))).toContain('archetype');
        expect(
            ids(vals({}, { classBased: false, hasArchetype: false }))
        ).not.toContain('archetype');
    });

    it('flags invalid scores and unfinished boards', () => {
        expect(
            missingRequired(def, ctx(vals({}, { scoresValid: false })))
        ).toEqual([{ stepId: 'abilities', questionId: 'scores' }]);
        expect(
            missingRequired(
                def,
                ctx(
                    vals(
                        {},
                        {
                            combatReady: false,
                            skillsReady: false,
                            choicesReady: false,
                        }
                    )
                )
            )
        ).toEqual([
            { stepId: 'combat', questionId: 'combat' },
            { stepId: 'skills', questionId: 'skills' },
            { stepId: 'choices', questionId: 'choices' },
        ]);
    });

    it('shows goals only when the draft has some', () => {
    });
});
