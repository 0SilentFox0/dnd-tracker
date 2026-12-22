import { describe, expect, it } from 'vitest';

import {
    missingRequired,
    screenOfQuestion,
    stepProgress,
    visibleQuestions,
    visibleScreens,
    visibleSteps,
} from '../steps';

import type { QuizContext, QuizDef } from '@/types/quiz';

type V = { n: string };

const def: QuizDef<V> = {
    steps: [
        {
            id: 'a',
            titleKey: 'a',
            questions: [
                {
                    id: 'q1',
                    titleKey: 'q1',
                    kind: 'name',
                    required: true,
                    isFilled: (v) => !!v.n,
                },
                {
                    id: 'q2',
                    titleKey: 'q2',
                    kind: 'custom',
                    advanced: true,
                    required: true,
                    isFilled: () => false,
                },
            ],
        },
        {
            id: 'b',
            titleKey: 'b',
            questions: [
                { id: 'q3', titleKey: 'q3', kind: 'custom', dmOnly: true },
            ],
        },
    ],
};

const ctx = (over: Partial<QuizContext<V>> = {}): QuizContext<V> => ({
    mode: 'quick',
    role: 'dm',
    values: { n: '' },
    ...over,
});

describe('quiz steps', () => {
    it('hides advanced questions in quick mode', () =>
        expect(visibleQuestions(def.steps[0], ctx()).map((x) => x.id)).toEqual([
            'q1',
        ]));
    it('hides dmOnly for player and drops the empty step', () =>
        expect(
            visibleSteps(def, ctx({ role: 'player' })).map((s) => s.id)
        ).toEqual(['a']));
    it('hidden required question does not block', () =>
        expect(missingRequired(def, ctx({ values: { n: 'X' } }))).toEqual([]));
    it('advanced exposes the hidden required one, in step order', () =>
        expect(
            missingRequired(def, ctx({ mode: 'advanced' })).map(
                (m) => m.questionId
            )
        ).toEqual(['q1', 'q2']));
    it('stepProgress counts only visible questions', () =>
        expect(stepProgress(def.steps[0], ctx())).toEqual({
            filled: 0,
            total: 1,
        }));
    it('stepProgress ignores questions without isFilled', () => {
        const d: QuizDef<V> = {
            steps: [
                {
                    id: 's',
                    titleKey: 's',
                    questions: [{ id: 'x', titleKey: 'x', kind: 'custom' }],
                },
            ],
        };

        expect(stepProgress(d.steps[0], ctx())).toEqual({
            filled: 0,
            total: 0,
        });
    });
    it('custom visible predicate is honored', () => {
        const d: QuizDef<V> = {
            steps: [
                {
                    id: 's',
                    titleKey: 's',
                    questions: [
                        {
                            id: 'x',
                            titleKey: 'x',
                            kind: 'custom',
                            visible: () => false,
                        },
                    ],
                },
            ],
        };

        expect(visibleSteps(d, ctx())).toEqual([]);
    });

    describe('screens', () => {
        const sd: QuizDef<V> = {
            steps: [
                {
                    id: 's',
                    titleKey: 's',
                    questions: [
                        { id: 'a', titleKey: 'a', kind: 'name', screen: 'one' },
                        {
                            id: 'b',
                            titleKey: 'b',
                            kind: 'custom',
                            screen: 'two',
                        },
                        {
                            id: 'c',
                            titleKey: 'c',
                            kind: 'custom',
                            screen: 'one',
                        },
                        { id: 'd', titleKey: 'd', kind: 'custom' },
                        {
                            id: 'e',
                            titleKey: 'e',
                            kind: 'custom',
                            screen: 'adv',
                            advanced: true,
                            required: true,
                            isFilled: () => false,
                        },
                    ],
                },
            ],
        };

        it('groups by screen in first-appearance order, ungrouped to main', () =>
            expect(
                visibleScreens(sd.steps[0], ctx()).map((s) => [
                    s.id,
                    s.questions.map((x) => x.id),
                ])
            ).toEqual([
                ['one', ['a', 'c']],
                ['two', ['b']],
                ['main', ['d']],
            ]));

        it('drops a screen whose questions are all hidden', () =>
            expect(
                visibleScreens(sd.steps[0], ctx({ mode: 'advanced' })).map(
                    (s) => s.id
                )
            ).toEqual(['one', 'two', 'main', 'adv']));

        it('finds the screen of a question and reports it for missing', () => {
            const c = ctx({ mode: 'advanced' });

            expect(screenOfQuestion(sd.steps[0], c, 'e')).toBe('adv');
            expect(missingRequired(sd, c)[0]).toMatchObject({
                stepId: 's',
                screenId: 'adv',
                questionId: 'e',
            });
        });
    });
});
