import { describe, expect, it } from 'vitest';

import {
    buildPlayerQuiz,
    type PlayerQuizStatus,
    type PlayerQuizValues,
} from '../player-quiz';
import { missingRequired, visibleScreens, visibleSteps } from '../steps';

import type { DraftInput } from '@/types/characters';
import type { QuizContext, QuizMode } from '@/types/quiz';

const def = buildPlayerQuiz();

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
        scoresValid: true,
        choiceIssues: 0,
        showChoices: true,
        showSkills: true,
        ...status,
    },
});

const ctx = (
    values: PlayerQuizValues,
    mode: QuizMode = 'quick'
): QuizContext<PlayerQuizValues> => ({ mode, role: 'player', values });

describe('buildPlayerQuiz', () => {
    it('lists all steps, dropping choices when unavailable', () => {
        expect(visibleSteps(def, ctx(vals())).map((s) => s.id)).toEqual([
            'basics',
            'abilities',
            'choices',
            'story',
        ]);
        expect(
            visibleSteps(def, ctx(vals({}, { showChoices: false }))).map(
                (s) => s.id
            )
        ).toEqual(['basics', 'abilities', 'story']);
    });

    it('gives the same screens in quick and advanced modes', () => {
        const screens = (mode: QuizMode) => {
            const c = ctx(vals(), mode);

            const by = (id: string) =>
                visibleScreens(
                    def.steps.find((s) => s.id === id) ?? def.steps[0],
                    c
                ).map((s) => s.id);

            return [by('basics'), by('story')];
        };

        expect(screens('quick')).toEqual([
            ['who', 'path', 'alignment'],
            ['portrait', 'story'],
        ]);
        expect(screens('advanced')).toEqual(screens('quick'));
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
        const expected = [
            { stepId: 'basics', screenId: 'path', questionId: 'class' },
        ];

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

    it('hides archetype in class mode or without the column', () => {
        const ids = (v: PlayerQuizValues) =>
            visibleScreens(def.steps[0], ctx(v))
                .flatMap((s) => s.questions)
                .map((x) => x.id);

        expect(ids(vals())).not.toContain('archetype');
        expect(ids(vals({}, { classBased: false }))).toContain('archetype');
        expect(
            ids(vals({}, { classBased: false, hasArchetype: false }))
        ).not.toContain('archetype');
    });

    it('flags invalid scores and choice issues', () => {
        expect(
            missingRequired(def, ctx(vals({}, { scoresValid: false })))
        ).toEqual([
            { stepId: 'abilities', screenId: 'scores', questionId: 'scores' },
        ]);
        expect(
            missingRequired(def, ctx(vals({}, { choiceIssues: 2 })))
        ).toEqual([
            { stepId: 'choices', screenId: 'main', questionId: 'choices' },
        ]);
    });

    it('shows goals only when the draft has some', () => {
        const ids = (v: PlayerQuizValues) =>
            visibleScreens(def.steps[3], ctx(v))
                .flatMap((s) => s.questions)
                .map((x) => x.id);

        expect(ids(vals())).not.toContain('goals');
        expect(
            ids(vals({ goals: [{ text: 'g', kind: 'personal' }] as never }))
        ).toContain('goals');
    });
});
