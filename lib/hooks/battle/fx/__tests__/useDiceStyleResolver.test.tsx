// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useDiceStyleResolver } from '@/lib/hooks/battle/fx/useDiceStyleResolver';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { DiceStyle } from '@/types/media/dice-style';

const styleA = { id: 'a' } as unknown as DiceStyle;

const styleB = { id: 'b' } as unknown as DiceStyle;

const styleDm = { id: 'dm' } as unknown as DiceStyle;

const player = (id: string, userId: string) => {
    const p = createMockParticipant();

    return { ...p, basicInfo: { ...p.basicInfo, id, controlledBy: userId } };
};

const state = vi.hoisted(() => ({
    order: [] as unknown[],
    data: null as unknown,
}));

vi.mock('@/lib/hooks/battle/scene/context/useBattleScene', () => ({
    useBattleSceneData: () => ({
        campaignId: 'c1',
        battle: { initiativeOrder: state.order },
    }),
}));

vi.mock('@/lib/hooks/account', () => ({
    useCampaignDiceStyles: () => ({ data: state.data }),
}));

const spec = (ids: (string | undefined)[]) => ({
    seed: 1,
    groups: [ids.map((rollerId) => ({ sides: 20 as const, value: 5, rollerId }))],
});

describe('useDiceStyleResolver', () => {
    it('gives each roller their own style, falling back to the actor', () => {
        state.order = [player('p1', 'u1'), player('p2', 'u2')];
        state.data = {
            dmUserId: 'dm',
            styles: { u1: styleA, u2: styleB, dm: styleDm },
        };

        const { result } = renderHook(() => useDiceStyleResolver());

        const out = result.current.styled(spec(['p1', 'p2', undefined]), 'p2');

        expect(out.groups[0].map((d) => d.style)).toEqual([
            styleA,
            styleB,
            styleB,
        ]);
        expect(result.current.styles).toHaveLength(3);
    });

    it('leaves absent rollers and unresolved queries unstyled', () => {
        state.order = [player('p1', 'u1')];
        state.data = { dmUserId: 'dm', styles: { u1: styleA } };

        const { result, rerender } = renderHook(() => useDiceStyleResolver());

        expect(
            result.current.styled(spec(['gone']), 'gone').groups[0][0].style
        ).toBeUndefined();

        state.data = null;
        rerender();

        const out = result.current.styled(spec(['p1']), 'p1');

        expect(out.groups[0][0].style).toBeUndefined();
        expect(result.current.styles).toEqual([]);
    });
});
