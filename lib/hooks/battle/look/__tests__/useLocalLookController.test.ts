// @vitest-environment happy-dom
import { useState } from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useLocalLookController } from '../useLocalLookController';

import type { BattleMapConfig, MapLight } from '@/types/battle-grid';

const MAP: BattleMapConfig = {
    cols: 8,
    rows: 8,
    background: null,
    opacity: 0.3,
};

const LAMP: MapLight = {
    x: 1,
    y: 1,
    radius: 4,
    color: '#ffb347',
    intensity: 0.9,
    flicker: 0.7,
};

const setup = () =>
    renderHook(() => {
        const [map, setMap] = useState(MAP);

        return { map, controller: useLocalLookController({ map, setMap }) };
    });

describe('useLocalLookController', () => {
    it('setLook writes into the local map and settles synchronously', () => {
        const { result } = setup();

        const onSettled = vi.fn();

        act(() =>
            result.current.controller.setLook({ floor: 3, wall: 'brick' }, onSettled)
        );

        expect(result.current.map.look).toEqual({ floor: 3, wall: 'brick' });
        expect(result.current.controller.look).toEqual({ floor: 3, wall: 'brick' });
        expect(onSettled).toHaveBeenCalledTimes(1);
    });

    it('setLook(null) removes the look', () => {
        const { result } = setup();

        act(() => result.current.controller.setLook({ floor: 3, wall: 'brick' }));
        act(() => result.current.controller.setLook(null));

        expect(result.current.map.look).toBeUndefined();
    });

    it('setLights writes manual lights', () => {
        const { result } = setup();

        const onSettled = vi.fn();

        act(() => result.current.controller.setLights([LAMP], onSettled));

        expect(result.current.map.lights).toEqual([LAMP]);
        expect(result.current.controller.lights).toEqual([LAMP]);
        expect(onSettled).toHaveBeenCalledTimes(1);
    });
});
