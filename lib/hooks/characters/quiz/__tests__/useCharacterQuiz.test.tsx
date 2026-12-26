// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useCharacterQuiz } from '@/lib/hooks/characters/quiz/useCharacterQuiz';
import type { QuizDef } from '@/types/characters/quiz';

interface V {
    name: string;
    extra: string;
}

const def: QuizDef<V> = {
    steps: [
        {
            id: 'a',
            questions: [
                {
                    id: 'name',
                    kind: 'name',
                    required: true,
                    isFilled: (v) => v.name.length > 0,
                },
            ],
        },
        {
            id: 'b',
            questions: [
                { id: 'adv', kind: 'custom', advanced: true },
            ],
        },
        {
            id: 'c',
            questions: [
                {
                    id: 'extra',
                    kind: 'custom',
                    required: true,
                    isFilled: (v) => v.extra.length > 0,
                },
            ],
        },
    ],
};

let KEY = '';

let seq = 0;

const setup = (values: V = { name: '', extra: '' }) =>
    renderHook(() =>
        useCharacterQuiz({ def, values, role: 'dm', storageKey: KEY })
    );

describe('useCharacterQuiz', () => {
    beforeEach(() => {
        localStorage.clear();
        KEY = `quiz-test-${seq++}`;
    });
    afterEach(() => vi.restoreAllMocks());

    it('defaults to quick mode with advanced steps hidden', () => {
        const { result } = setup();

        expect(result.current.mode).toBe('quick');
        expect(result.current.steps.map((s) => s.id)).toEqual(['a', 'c']);
    });

    it('lists the visible questions of the current step', () => {
        const { result } = setup();

        expect(result.current.questions.map((x) => x.id)).toEqual(['name']);

        act(() => result.current.goTo('c'));

        expect(result.current.questions.map((x) => x.id)).toEqual(['extra']);
    });

    it('advanced mode adds steps', () => {
        const { result } = setup();

        act(() => result.current.setMode('advanced'));

        expect(result.current.steps.map((s) => s.id)).toEqual(['a', 'b', 'c']);
    });

    it('moves to the next visible step when the current one disappears', () => {
        const { result } = setup();

        act(() => result.current.setMode('advanced'));
        act(() => result.current.goTo('b'));
        act(() => result.current.setMode('quick'));

        expect(result.current.step.id).toBe('c');
    });

    it('next/back stay within bounds without requiring fields', () => {
        const { result } = setup();

        act(() => result.current.back());
        expect(result.current.isFirst).toBe(true);
        expect(result.current.stepIndex).toBe(0);

        act(() => result.current.next());
        act(() => result.current.next());

        expect(result.current.isLast).toBe(true);
        expect(result.current.step.id).toBe('c');
    });

    it('canCreate reflects missing required answers', () => {
        const empty = setup();

        expect(empty.result.current.missing).toHaveLength(2);
        expect(empty.result.current.canCreate).toBe(false);

        const full = setup({ name: 'x', extra: 'y' });

        expect(full.result.current.canCreate).toBe(true);
    });

    it('goToFirstMissing jumps to the first missing step', () => {
        const { result } = setup({ name: 'x', extra: '' });

        act(() => result.current.goToFirstMissing());

        expect(result.current.step.id).toBe('c');
    });

    it('persists the mode', () => {
        const { result } = setup();

        act(() => result.current.setMode('advanced'));

        expect(localStorage.getItem(KEY)).toBe('advanced');
    });

    it('falls back to quick when localStorage throws', () => {
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('blocked');
        });

        const { result } = setup();

        expect(result.current.mode).toBe('quick');
    });

    it('ignores an invalid stored value', () => {
        localStorage.setItem(KEY, 'bogus');

        expect(setup().result.current.mode).toBe('quick');
    });

    it('Continue always lands on the next stepper item, back on the previous', () => {
        const { result } = setup();

        act(() => result.current.setMode('advanced'));

        const order = result.current.steps.map((s) => s.id);

        for (const id of order.slice(1)) {
            act(() => result.current.next());
            expect(result.current.step.id).toBe(id);
        }

        for (const id of order.slice(0, -1).reverse()) {
            act(() => result.current.back());
            expect(result.current.step.id).toBe(id);
        }
    });
});
