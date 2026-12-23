// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useCharacterQuiz } from '@/lib/hooks/characters/useCharacterQuiz';
import type { QuizDef } from '@/types/quiz';

interface V {
    name: string;
    extra: string;
}

const screenDef: QuizDef<V> = {
    steps: [
        {
            id: 'a',
            titleKey: 'a',
            questions: [
                { id: 'q1', titleKey: 'q1', kind: 'name', screen: 's1' },
                { id: 'q2', titleKey: 'q2', kind: 'custom', screen: 's2' },
            ],
        },
        {
            id: 'b',
            titleKey: 'b',
            questions: [
                { id: 'q3', titleKey: 'q3', kind: 'custom', screen: 't1' },
                {
                    id: 'q4',
                    titleKey: 'q4',
                    kind: 'custom',
                    screen: 't2',
                    required: true,
                    isFilled: () => false,
                },
            ],
        },
    ],
};

const def: QuizDef<V> = {
    steps: [
        {
            id: 'a',
            titleKey: 'a',
            questions: [
                {
                    id: 'name',
                    titleKey: 'name',
                    kind: 'name',
                    required: true,
                    isFilled: (v) => v.name.length > 0,
                },
            ],
        },
        {
            id: 'b',
            titleKey: 'b',
            questions: [
                { id: 'adv', titleKey: 'adv', kind: 'custom', advanced: true },
            ],
        },
        {
            id: 'c',
            titleKey: 'c',
            questions: [
                {
                    id: 'extra',
                    titleKey: 'extra',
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

    describe('screens', () => {
        const setupScreens = () =>
            renderHook(() =>
                useCharacterQuiz({
                    def: screenDef,
                    values: { name: '', extra: '' },
                    role: 'dm',
                    storageKey: KEY,
                })
            );

        const at = (r: { current: ReturnType<typeof useCharacterQuiz<V>> }) => [
            r.current.step.id,
            r.current.screen.id,
        ];

        it('walks screens inside a step, then crosses to the next step', () => {
            const { result } = setupScreens();

            expect(at(result)).toEqual(['a', 's1']);
            expect(result.current.isFirst).toBe(true);

            act(() => result.current.next());
            expect(at(result)).toEqual(['a', 's2']);

            act(() => result.current.next());
            expect(at(result)).toEqual(['b', 't1']);

            act(() => result.current.next());
            expect(at(result)).toEqual(['b', 't2']);
            expect(result.current.isLast).toBe(true);
        });

        it('back crosses into the last screen of the previous step', () => {
            const { result } = setupScreens();

            act(() => result.current.goTo('b'));
            expect(at(result)).toEqual(['b', 't1']);

            act(() => result.current.back());
            expect(at(result)).toEqual(['a', 's2']);
        });

        it('goTo lands on the first screen of the step', () => {
            const { result } = setupScreens();

            act(() => result.current.next());
            act(() => result.current.goTo('a'));

            expect(at(result)).toEqual(['a', 's1']);
        });

        it('goToFirstMissing lands on the screen holding the question', () => {
            const { result } = setupScreens();

            act(() => result.current.goToFirstMissing());

            expect(at(result)).toEqual(['b', 't2']);
        });
    });
});
