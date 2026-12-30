// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { type StoryAppearance, useStoryQuiz } from '../useStoryQuiz';

const fixedRng = (roll: number) => () => (roll - 1 + 0.5) / 100;

const look = (key: string): StoryAppearance => ({
    key,
    text: (id) => `${key}-${id}`,
});

const hook = (appearance?: StoryAppearance) =>
    renderHook(
        ({ a }: { a?: StoryAppearance }) =>
            useStoryQuiz({ rng: fixedRng(37), appearance: a }),
        { initialProps: { a: appearance } }
    );

describe('useStoryQuiz', () => {
    it('roll sets the translated table row', () => {
        const { result } = hook();

        act(() => result.current.roll('origin'));

        expect(result.current.answers.origin).toBe('heroStory.tables.origin.4');
    });

    it('rollAll keeps filled answers', () => {
        const { result } = hook();

        act(() => result.current.set('origin', 'my own'));
        act(() => result.current.rollAll());

        expect(result.current.answers.origin).toBe('my own');
        expect(result.current.answers.family).toBe('heroStory.tables.family.4');
        expect(result.current.answers.age).toBeUndefined();
    });

    it('asks about the looks only when the system gives an appearance', () => {
        const without = hook();

        const withIt = hook(look('elf'));

        const ids = (r: typeof without) =>
            r.result.current.blocks.map((b) => b.id);

        expect(ids(without)).not.toContain('appearance');
        expect(ids(withIt)).toContain('appearance');

        act(() => without.result.current.roll('age'));
        act(() => withIt.result.current.roll('age'));

        expect(without.result.current.answers.age).toBeUndefined();
        expect(withIt.result.current.answers.age).toBe('elf-age');
    });

    it('compose phrases answers through story.sentences', () => {
        const { result } = hook();

        act(() => result.current.set('origin', 'X'));
        act(() => result.current.set('secret', 'S'));

        const c = result.current.compose();

        expect(c.background).toContain('heroStory.sentences.origin');
        expect(c.goals).toEqual([{ text: 'S', kind: 'secret' }]);
    });

    it('a changed appearance drops the answers about the looks', () => {
        const { result, rerender } = hook(look('elf'));

        act(() => result.current.set('age', '30'));
        act(() => result.current.set('origin', 'X'));
        rerender({ a: look('dwarf') });

        expect(result.current.answers.age).toBeUndefined();
        expect(result.current.answers.origin).toBe('X');

        rerender({ a: undefined });

        expect(result.current.compose().background).not.toContain(
            'heroStory.sentences.age'
        );
    });
});
