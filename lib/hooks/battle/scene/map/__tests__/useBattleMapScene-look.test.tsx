// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { useBattleMapScene } from '@/lib/hooks/battle/scene/map/useBattleMapScene';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import type { BattleMapConfig } from '@/types/battle/grid';

const MAP: BattleMapConfig = {
    cols: 10,
    rows: 5,
    background: null,
    opacity: 0.3,
};

function setup(over: Parameters<typeof fakeScene>[0]) {
    const scene = fakeScene(over);

    const hook = renderHook(() => useBattleMapScene(), {
        wrapper: scene.wrapper,
    });

    const current = () => {
        if (!hook.result.current) throw new Error('scene is null');

        return hook.result.current;
    };

    return { ...scene, current };
}

describe('useBattleMapScene look tool', () => {
    it('is absent for players and for maze maps', () => {
        expect(setup({ isDM: false, map: MAP }).current().lookTool).toBeNull();
        expect(
            setup({
                isDM: true,
                map: mazeMap({ exit: { x: 7, y: 0 } }, 8, 6),
            }).current().lookTool
        ).toBeNull();
    });

    it('an active look tool counts as a map tool and stops placement', () => {
        const { current } = setup({ isDM: true, map: MAP });

        act(() => current().placement?.toggle());
        expect(current().placement?.active).toBe(true);

        act(() => current().lookTool?.setTool('paint'));

        expect(current().lookTool?.active).toBe(true);
        expect(current().placement?.active).toBe(false);
    });

    it('opening a palette closes the look tool', () => {
        const { current } = setup({ isDM: true, map: MAP });

        act(() => current().lookTool?.setTool('light'));
        expect(current().lookTool?.active).toBe(true);

        act(() => current().terrainTool?.toggle());

        expect(current().terrainTool?.active).toBe(true);
        expect(current().lookTool?.active).toBe(false);
    });

    it('opening ambient light closes the look tool and vice versa', () => {
        const { current } = setup({ isDM: true, map: MAP });

        act(() => current().lookTool?.setTool('paint'));
        act(() => current().lightTool?.toggle());

        expect(current().lightTool?.active).toBe(true);
        expect(current().lookTool?.active).toBe(false);

        act(() => current().lookTool?.setTool('light'));

        expect(current().lookTool?.active).toBe(true);
        expect(current().lightTool?.active).toBe(false);
    });

    it('does not leak into scene.modeTools', () => {
        const { current } = setup({ isDM: true, map: MAP });

        act(() => current().lookTool?.setTool('paint'));

        expect(current().modeTools).toBeNull();
    });
});
