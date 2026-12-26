// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useCastTargets } from '../useCastTargets';

const roster = [
    { id: 'hero', name: 'Aria' },
    { id: 'a', name: 'Bran' },
    { id: 'b', name: 'Cora' },
];

vi.mock('@/lib/hooks/characters/useCharacterRoster', () => ({
    useCharacterRoster: (_c: string, enabled: boolean) => ({
        data: enabled ? roster : undefined,
    }),
}));

const sheet = { kind: 'sheetEffect', duration: { amount: 1, unit: 'hour' } };

const spell = (targeting: object, effects: object[] = [sheet]) =>
    ({
        id: 's',
        name: 'S',
        level: 0,
        executionMode: 'utility',
        targeting,
        spellEffects: effects,
    }) as never;

describe('useCastTargets', () => {
    it('does not pick for a self spell or one without a sheet effect', () => {
        const self = renderHook(() =>
            useCastTargets('c', 'hero', spell({ kind: 'self' }))
        );

        expect(self.result.current.picks).toBe(false);

        const plain = renderHook(() =>
            useCastTargets('c', 'hero', spell({ kind: 'ally' }, []))
        );

        expect(plain.result.current.picks).toBe(false);
    });

    it('defaults to the caster and caps a multi-target pick', () => {
        const { result } = renderHook(() =>
            useCastTargets(
                'c',
                'hero',
                spell({ kind: 'area', side: 'ally', maxTargets: 2 })
            )
        );

        expect(result.current.selected).toEqual(['hero']);

        act(() => result.current.toggle('a'));
        act(() => result.current.toggle('b'));

        expect(result.current.selected).toEqual(['hero', 'a']);
    });

    it('a single-target spell replaces the pick and keeps at least one', () => {
        const { result } = renderHook(() =>
            useCastTargets('c', 'hero', spell({ kind: 'ally' }))
        );

        act(() => result.current.toggle('a'));

        expect(result.current.selected).toEqual(['a']);

        act(() => result.current.toggle('a'));

        expect(result.current.selected).toEqual(['a']);
    });

    it('flags an askDm spell', () => {
        const { result } = renderHook(() =>
            useCastTargets(
                'c',
                'hero',
                spell({ kind: 'self' }, [{ kind: 'askDm' }])
            )
        );

        expect(result.current.asksDm).toBe(true);
    });

    it('a travel spell pins the caster and caps companions', () => {
        const { result } = renderHook(() =>
            useCastTargets(
                'c',
                'hero',
                spell({ kind: 'self' }, [{ kind: 'worldTravel', companions: 1 }])
            )
        );

        expect(result.current).toMatchObject({
            picks: true,
            travels: true,
            limit: 2,
        });

        act(() => result.current.toggle('hero'));
        act(() => result.current.toggle('a'));
        act(() => result.current.toggle('b'));

        expect(result.current.selected).toEqual(['hero', 'a']);
    });

    it('a solo travel spell offers no companions', () => {
        const { result } = renderHook(() =>
            useCastTargets(
                'c',
                'hero',
                spell({ kind: 'self' }, [{ kind: 'worldTravel', companions: 0 }])
            )
        );

        expect(result.current).toMatchObject({ picks: false, travels: true });
    });
});
