// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { newPlanTrigger, usePlanDraft } from '../usePlanDraft';

describe('usePlanDraft', () => {
    it('adds a trigger with defaults', () => {
        const { result } = renderHook(() => usePlanDraft([]));

        act(() => result.current.set.add('roundStart'));

        const [t] = result.current.triggers;

        expect(t).toMatchObject({
            mode: 'ask',
            repeat: false,
            enabled: true,
            when: { type: 'roundStart', round: 1 },
        });
        expect(t.actions).toHaveLength(1);
        expect(result.current.dirty).toBe(true);
    });

    it('updates, moves and removes', () => {
        const { result } = renderHook(() => usePlanDraft([]));

        act(() => result.current.set.add('down'));
        act(() => result.current.set.add('dead'));

        const [a, b] = result.current.triggers.map((t) => t.id);

        act(() => result.current.set.update(a, { label: 'x' }));
        expect(result.current.triggers[0].label).toBe('x');

        act(() => result.current.set.move(a, 1));
        expect(result.current.triggers.map((t) => t.id)).toEqual([b, a]);

        act(() => result.current.set.move(a, 1));
        expect(result.current.triggers.map((t) => t.id)).toEqual([b, a]);

        act(() => result.current.set.remove(b));
        expect(result.current.triggers.map((t) => t.id)).toEqual([a]);
    });

    it('reset clears dirty', () => {
        const { result } = renderHook(() => usePlanDraft([]));

        expect(result.current.dirty).toBe(false);
        act(() => result.current.set.add('roundEnd'));
        expect(result.current.dirty).toBe(true);
        act(() => result.current.reset());
        expect(result.current.triggers).toEqual([]);
        expect(result.current.dirty).toBe(false);
    });

    describe('server updates', () => {
        const server = (label: string) => [
            { ...newPlanTrigger('roundStart'), id: 't1', label },
        ];

        it('adopts new server triggers while clean', () => {
            const { result, rerender } = renderHook(
                ({ initial }) => usePlanDraft(initial),
                { initialProps: { initial: server('a') } }
            );

            rerender({ initial: server('b') });

            expect(result.current.triggers[0].label).toBe('b');
            expect(result.current.dirty).toBe(false);
            expect(result.current.serverChanged).toBe(false);
        });

        it('keeps local edits and flags the server change while dirty', () => {
            const { result, rerender } = renderHook(
                ({ initial }) => usePlanDraft(initial),
                { initialProps: { initial: server('a') } }
            );

            act(() => result.current.set.update('t1', { label: 'mine' }));

            rerender({ initial: server('b') });

            expect(result.current.triggers[0].label).toBe('mine');
            expect(result.current.dirty).toBe(true);
            expect(result.current.serverChanged).toBe(true);

            act(() => result.current.reset());

            expect(result.current.triggers[0].label).toBe('b');
            expect(result.current.serverChanged).toBe(false);
        });

        it('does not flag a change when the server echoes the saved draft', () => {
            const { result, rerender } = renderHook(
                ({ initial }) => usePlanDraft(initial),
                { initialProps: { initial: server('a') } }
            );

            act(() => result.current.set.update('t1', { label: 'saved' }));

            rerender({ initial: server('saved') });

            expect(result.current.dirty).toBe(false);
            expect(result.current.serverChanged).toBe(false);

            act(() => result.current.set.update('t1', { label: 'more' }));

            expect(result.current.serverChanged).toBe(false);
        });

        it('ignores re-renders with identical content', () => {
            const { result, rerender } = renderHook(
                ({ initial }) => usePlanDraft(initial),
                { initialProps: { initial: server('a') } }
            );

            act(() => result.current.set.update('t1', { label: 'mine' }));

            rerender({ initial: server('a') });

            expect(result.current.triggers[0].label).toBe('mine');
            expect(result.current.serverChanged).toBe(false);
        });
    });
});

describe('usePlanDraft submit', () => {
    const server = (url: string) => [
        {
            ...newPlanTrigger('roundStart'),
            id: 't1',
            actions: [{ type: 'background' as const, url }],
        },
    ];

    it('adopts the normalized server value after a save without a notice', () => {
        const { result, rerender } = renderHook(
            ({ initial }) => usePlanDraft(initial),
            { initialProps: { initial: server('https://x.test/old.webp') } }
        );

        act(() =>
            result.current.set.update('t1', {
                actions: [{ type: 'background', url: 'data:image/png;base64,AA' }],
            })
        );
        act(() => result.current.submit());

        rerender({ initial: server('https://x.test/new.webp') });

        expect(result.current.triggers).toEqual(server('https://x.test/new.webp'));
        expect(result.current.dirty).toBe(false);
        expect(result.current.serverChanged).toBe(false);
    });

    it('keeps the draft when the save failed and the server changed', () => {
        const { result, rerender } = renderHook(
            ({ initial }) => usePlanDraft(initial),
            { initialProps: { initial: server('https://x.test/a.webp') } }
        );

        act(() =>
            result.current.set.update('t1', { label: 'mine' })
        );
        act(() => result.current.submit());
        act(() => result.current.unsubmit());

        rerender({ initial: server('https://x.test/b.webp') });

        expect(result.current.triggers[0].label).toBe('mine');
        expect(result.current.serverChanged).toBe(true);
    });
});
