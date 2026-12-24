// @vitest-environment happy-dom
import { useLayoutEffect } from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useWorldSelection } from '../useWorldSelection';

type Props = { mapId: string | null; initialSelectedId?: string };

const setup = (initial: Props) =>
    renderHook((p: Props) => useWorldSelection(p), { initialProps: initial });

describe('useWorldSelection', () => {
    it('starts with initialSelectedId selected and no enemy', () => {
        const { result } = setup({ mapId: 'm1', initialSelectedId: 'k1' });

        expect(result.current.marker.id).toBe('k1');
        expect(result.current.enemy.id).toBeNull();
    });

    it('a changed initialSelectedId is selected in the same commit', () => {
        const seen: (string | null)[] = [];

        const { rerender, result } = renderHook(
            (p: Props) => {
                const s = useWorldSelection(p);

                useLayoutEffect(() => {
                    seen.push(s.marker.id);
                });

                return s;
            },
            { initialProps: { mapId: 'm1' } as Props }
        );

        rerender({ mapId: 'm1', initialSelectedId: 'k2' });

        expect(seen).toEqual([null, 'k2']);
        expect(result.current.marker.id).toBe('k2');
    });

    it('manual select wins until initialSelectedId changes again', () => {
        const { result, rerender } = setup({
            mapId: 'm1',
            initialSelectedId: 'k1',
        });

        act(() => result.current.marker.select('k9'));
        rerender({ mapId: 'm1', initialSelectedId: 'k1' });

        expect(result.current.marker.id).toBe('k9');

        rerender({ mapId: 'm1', initialSelectedId: 'k3' });

        expect(result.current.marker.id).toBe('k3');
    });

    it('initialSelectedId turning undefined keeps the selection', () => {
        const { result, rerender } = setup({
            mapId: 'm1',
            initialSelectedId: 'k1',
        });

        rerender({ mapId: 'm1' });

        expect(result.current.marker.id).toBe('k1');
    });

    it('the enemy pin is dropped when the map changes and stays dropped', () => {
        const { result, rerender } = setup({ mapId: 'm1' });

        act(() => result.current.enemy.set('e1'));

        expect(result.current.enemy.id).toBe('e1');

        rerender({ mapId: 'm2' });

        expect(result.current.enemy.id).toBeNull();

        rerender({ mapId: 'm1' });

        expect(result.current.enemy.id).toBeNull();
    });

    it('select and set keep their identity across renders', () => {
        const { result, rerender } = setup({ mapId: 'm1' });

        const { select } = result.current.marker;

        const set = result.current.enemy.set;

        rerender({ mapId: 'm2', initialSelectedId: 'k1' });

        expect(result.current.marker.select).toBe(select);
        expect(result.current.enemy.set).toBe(set);
    });
});
