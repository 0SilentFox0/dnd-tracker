import { describe, expect, it } from 'vitest';

import {
    missingRequired,
    stepProgress,
    visibleQuestions,
    visibleSteps,
} from '../steps';

import type { QuizContext, QuizDef } from '@/types/characters/quiz';

type V = { n: string };

const def: QuizDef<V> = {
    steps: [
        {
            id: 'a',
            questions: [
                {
                    id: 'q1',
                    kind: 'name',
                    required: true,
                    isFilled: (v) => !!v.n,
                },
                {
                    id: 'q2',
                    kind: 'custom',
                    advanced: true,
                    required: true,
                    isFilled: () => false,
                },
            ],
        },
        {
            id: 'b',
            questions: [
                { id: 'q3', kind: 'custom', dmOnly: true },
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
                    questions: [{ id: 'x', kind: 'custom' }],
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
                    questions: [
                        {
                            id: 'x',
                            kind: 'custom',
                            visible: () => false,
                        },
                    ],
                },
            ],
        };

        expect(visibleSteps(d, ctx())).toEqual([]);
    });
});
