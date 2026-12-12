// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useMapLookController } from '../useMapLookController';

import type { BattleMapConfig, MapLight } from '@/types/battle-grid';

const MAP: BattleMapConfig = {
    cols: 8,
    rows: 8,
    background: null,
    opacity: 0.3,
    look: { floor: 2, wall: 'stone' },
};

const LAMP: MapLight = {
    x: 1,
    y: 1,
    radius: 4,
    color: '#ffb347',
    intensity: 0.9,
    flicker: 0.7,
};

function setup(map: BattleMapConfig | null = MAP, isPending = false) {
    const mutate = vi.fn();

    const hook = renderHook(() =>
        useMapLookController({ map, mutation: { mutate, isPending } })
    );

    return { ...hook, mutate };
}

describe('useMapLookController', () => {
    it('setLook sends { look } and forwards onSettled', () => {
        const { result, mutate } = setup();

        const onSettled = vi.fn();

        const next = { floor: 5, wall: 'brick' };

        result.current.setLook(next, onSettled);

        expect(mutate).toHaveBeenCalledWith({ look: next }, { onSettled });
    });

    it('setLook(null) clears the look and omits options without a callback', () => {
        const { result, mutate } = setup();

        result.current.setLook(null);

        expect(mutate).toHaveBeenCalledWith({ look: null }, undefined);
    });

    it('setLights sends { lights } only', () => {
        const { result, mutate } = setup();

        const onSettled = vi.fn();

        result.current.setLights([LAMP], onSettled);

        expect(mutate).toHaveBeenCalledWith({ lights: [LAMP] }, { onSettled });
    });

    it('reads look and manual lights from the map; pending mirrors isPending', () => {
        const { result } = setup({ ...MAP, lights: [LAMP] }, true);

        expect(result.current.look).toBe(MAP.look);
        expect(result.current.lights).toEqual([LAMP]);
        expect(result.current.pending).toBe(true);
    });

    it('falls back to legacy look.lights and to no lights without a map', () => {
        const legacy = { ...MAP, look: { ...MAP.look!, lights: [LAMP] } };

        expect(setup(legacy).result.current.lights).toEqual([LAMP]);
        expect(setup(null).result.current.lights).toEqual([]);
    });
});
