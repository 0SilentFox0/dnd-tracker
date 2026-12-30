// @vitest-environment happy-dom
import { useState } from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { type StoryFields, useStoryIdentity } from '../useStoryIdentity';
import { useStoryQuiz } from '../useStoryQuiz';

const hook = (initial: StoryFields = {}) =>
    renderHook(() => {
        const story = useStoryQuiz({ rng: () => 0 });

        const [value, setValue] = useState<StoryFields>(initial);

        const identity = useStoryIdentity({
            story,
            value,
            onChange: (patch) => setValue((prev) => ({ ...prev, ...patch })),
            goalsMax: 30,
        });

        return { story, identity, value, setValue };
    });

type Hook = ReturnType<typeof hook>['result'];

const answer = (r: Hook, id: 'origin' | 'secret', text: string) =>
    act(() => r.current.story.set(id, text));

const apply = (r: Hook) => {
    let out: StoryFields = {};

    act(() => {
        out = r.current.identity.apply();
    });

    return out;
};

describe('useStoryIdentity', () => {
    it('returns the composed biography and goals before the next render', () => {
        const { result } = hook();

        answer(result, 'origin', 'X');
        answer(result, 'secret', 'S');

        let out: StoryFields = {};

        act(() => {
            out = result.current.identity.apply();
        });

        expect(out.background).toContain('heroStory.sentences.origin');
        expect(out.goals).toEqual([{ text: 'S', kind: 'secret' }]);
        expect(result.current.value).toEqual(out);
    });

    it('sends nothing without answers', () => {
        const { result } = hook();

        expect(apply(result)).toEqual({});
    });

    it('follows the answers while the biography is the quiz own', () => {
        const { result } = hook();

        answer(result, 'origin', 'X');
        apply(result);
        answer(result, 'origin', '');

        expect(apply(result).background).toBe('');
    });

    it.each([
        ['typed by hand', (r: Hook) => r.current.identity.set({ background: 'mine' })],
        ['brought from outside', (r: Hook) => r.current.setValue({ background: 'mine' })],
    ])('keeps a biography %s and offers the story', (_, write) => {
        const { result } = hook();

        answer(result, 'origin', 'X');
        apply(result);
        act(() => write(result));
        answer(result, 'origin', 'Y');

        expect(apply(result).background).toBe('mine');
        expect(result.current.identity.quiz.canReplace).toBe(true);

        act(() => result.current.identity.quiz.replace());

        expect(result.current.value.background).toContain(
            'heroStory.sentences.origin'
        );
        expect(result.current.identity.quiz.canReplace).toBe(false);
    });

    it('keeps the biography of a saved hero', () => {
        const { result } = hook({ background: 'saved' });

        answer(result, 'origin', 'X');

        expect(apply(result).background).toBe('saved');
    });

    it('does not bring back a goal removed by hand', () => {
        const { result } = hook();

        answer(result, 'secret', 'S');
        apply(result);
        act(() => result.current.identity.set({ goals: [] }));
        answer(result, 'origin', 'X');

        expect(apply(result).goals).toEqual([]);
    });
});
