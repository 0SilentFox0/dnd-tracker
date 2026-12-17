// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useMapGenerator } from '../useMapGenerator';

afterEach(() => vi.restoreAllMocks());

const setup = (opts?: Parameters<typeof useMapGenerator>[0]) =>
    renderHook(() => useMapGenerator(opts));

describe('useMapGenerator', () => {
    it('starts with a valid forest draft', () => {
        const { result } = setup();

        expect(result.current.params.biome).toBe('forest');
        expect(result.current.params.site).toBe('none');
        expect(result.current.draft.issues).toEqual([]);
        expect(result.current.draft.generated).not.toBeNull();
        expect(result.current.size.editable).toBe(true);
    });

    it('allows a village in a meadow with a road', () => {
        const { result } = setup();

        act(() => result.current.actions.patch({ biome: 'meadow', road: true, site: 'village' }));

        expect(result.current.params.site).toBe('village');
        expect(result.current.draft.generated).not.toBeNull();
    });

    it('village in forest yields a valid scene', () => {
        const { result } = setup();

        act(() => result.current.actions.patch({ site: 'village' }));

        expect(result.current.params).toMatchObject({
            biome: 'meadow',
            road: true,
            site: 'village',
        });
        expect(result.current.draft.issues).toEqual([]);
        expect(result.current.draft.generated).not.toBeNull();
    });

    it('exposes adjustments of the last patch', () => {
        const { result } = setup();

        act(() => result.current.actions.patch({ site: 'village' }));

        expect(result.current.adjusted).toEqual([
            { field: 'road', to: true },
            { field: 'biome', to: 'meadow' },
        ]);

        act(() => result.current.actions.patch({ road: false }));

        expect(result.current.params.site).toBe('none');
        expect(result.current.adjusted).toEqual([
            { field: 'site', to: 'none', reason: 'road' },
        ]);
        expect(result.current.draft.generated).not.toBeNull();
    });

    it('drops a village when the biome has none and reports it', () => {
        const { result } = setup();

        act(() => result.current.actions.patch({ biome: 'meadow', road: true, site: 'village' }));
        act(() => result.current.actions.patch({ biome: 'swamp' }));

        expect(result.current.params.site).toBe('none');
        expect(result.current.adjusted).toEqual([
            { field: 'site', to: 'none', reason: 'biome' },
        ]);
    });

    it('clears adjustments on the next patch, seed and dims change', () => {
        const { result } = setup();

        const adjust = () =>
            act(() => result.current.actions.patch({ site: 'village' }));

        adjust();
        act(() => result.current.actions.patch({ density: 'dense' }));
        expect(result.current.adjusted).toEqual([]);

        act(() => result.current.actions.patch({ site: 'none' }));
        act(() => result.current.actions.patch({ biome: 'forest' }));
        adjust();
        act(() => result.current.actions.setSeed(7));
        expect(result.current.adjusted).toEqual([]);

        act(() => result.current.actions.patch({ site: 'none' }));
        act(() => result.current.actions.patch({ biome: 'forest' }));
        adjust();
        act(() => result.current.actions.setDims({ cols: 25 }));
        expect(result.current.adjusted).toEqual([]);
    });

    it('keeps the draft when a patch changes nothing', () => {
        const { result } = setup();

        const { draft, params } = result.current;

        act(() => result.current.actions.patch({ biome: params.biome, water: params.water }));

        expect(result.current.params).toBe(params);
        expect(result.current.draft.revision).toBe(draft.revision);
    });

    it('builds nothing while disabled and builds it once enabled', () => {
        const { result, rerender } = renderHook(
            ({ enabled }) => useMapGenerator({ enabled }),
            { initialProps: { enabled: false } }
        );

        expect(result.current.draft.generated).toBeNull();

        rerender({ enabled: true });

        expect(result.current.draft.generated).not.toBeNull();
    });

    it('regenerate changes the seed, revision and generated map', () => {
        vi.spyOn(Math, 'random').mockReturnValueOnce(0.1).mockReturnValue(0.9);

        const { result } = setup();

        const { seed } = result.current.params;

        const { revision, generated: scene } = result.current.draft;

        act(() => result.current.actions.regenerate());

        expect(result.current.params.seed).not.toBe(seed);
        expect(result.current.draft.revision).toBeGreaterThan(revision);
        expect(result.current.draft.generated).not.toEqual(scene);
    });

    it.each([
        [1.5, 1],
        [-1, 4294967295],
        [Number.NaN, 0],
        [2 ** 32 + 5, 5],
    ])('normalises seed %s to %s', (input, expected) => {
        const { result } = setup();

        act(() => result.current.actions.setSeed(input));

        expect(result.current.params.seed).toBe(expected);
        expect(result.current.draft.generated).not.toBeNull();
    });

    it.each([
        [4, 60],
        [60, 4],
        [17, 41],
    ])('generates a %sx%s map', (cols, rows) => {
        const { result } = setup();

        act(() => result.current.actions.setDims({ cols, rows }));

        expect(result.current.size.dims).toMatchObject({ cols, rows });
        expect(result.current.draft.generated).not.toBeNull();
    });

    it('reports a size out of range without a generated map', () => {
        const { result } = setup();

        act(() => result.current.actions.setDims({ cols: 3 }));

        expect(result.current.draft.generated).toBeNull();
        expect(result.current.draft.issues.map((i) => i.code)).toContain('sizeOutOfRange');
    });

    it('locks the size and reports a hex grid for fixed dims', () => {
        const { result } = setup({ fixedDims: { cols: 20, rows: 20, gridType: 'hex' } });

        act(() => result.current.actions.setDims({ cols: 30 }));

        expect(result.current.size.editable).toBe(false);
        expect(result.current.size.dims.cols).toBe(20);
        expect(result.current.draft.generated).toBeNull();
        expect(result.current.draft.issues.map((i) => i.code)).toContain('gridNotSquare');
    });

    it('reports a hex grid for editable initial dims', () => {
        const { result } = setup({ initialDims: { cols: 20, rows: 12, gridType: 'hex' } });

        expect(result.current.size.editable).toBe(true);
        expect(result.current.size.dims.gridType).toBe('hex');
        expect(result.current.draft.generated).toBeNull();
        expect(result.current.draft.issues.map((i) => i.code)).toContain('gridNotSquare');
    });

    it('builds the same scene for the same seed and params', () => {
        const a = setup();

        const b = setup();

        act(() => a.result.current.actions.setSeed(77));
        act(() => b.result.current.actions.setSeed(77));

        expect(a.result.current.draft.generated).toEqual(b.result.current.draft.generated);
    });
});
