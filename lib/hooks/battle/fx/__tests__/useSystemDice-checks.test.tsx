// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useSystemDice } from '@/lib/hooks/battle/fx/useSystemDice';

const state = vi.hoisted(() => ({ scene: undefined as unknown }));

vi.mock('@/lib/hooks/battle/modes/useModeView', () => ({
    useModeView: () => ({ visible: () => true }),
}));
vi.mock('@/lib/hooks/battle/scene/context/useBattleScene', () => ({
    useBattleSceneData: () => state.scene,
}));

const scene = (lastCheck?: object) => ({
    battle: {
        battleLog: [],
        initiativeOrder: [
            { basicInfo: { id: 'o' }, battleData: { lastCheck } },
        ],
    },
});

describe('the die of a check', () => {
    it('is thrown for a new roll only', () => {
        state.scene = scene({ id: 'old', sides: 10, die: 2 });

        const hook = renderHook(() => useSystemDice());

        expect(hook.result.current).toEqual([]);

        state.scene = scene({ id: 'new', sides: 10, die: 9 });
        hook.rerender();

        expect(hook.result.current).toMatchObject([
            {
                key: 'check:new',
                actorId: 'o',
                spec: { groups: [[{ sides: 10, value: 9 }]] },
            },
        ]);
    });
});
