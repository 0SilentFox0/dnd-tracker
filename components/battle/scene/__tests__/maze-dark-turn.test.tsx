// @vitest-environment happy-dom

import { act, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import '@/components/systems/registry';
import { BattleScreen } from '@/components/battle/scene/BattleScreen';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { render } from '@/lib/i18n/test/render-uk';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';

const nextTurn = vi.hoisted(() => vi.fn());

vi.mock('@/lib/hooks/battles', async (orig) => ({
    ...(await orig<object>()),
    useNextTurn: () => ({ mutate: nextTurn, isPending: false }),
}));

vi.mock('@/lib/hooks/common/device/useMediaQuery', () => ({
    useMediaQuery: () => false,
}));

vi.stubGlobal(
    'ResizeObserver',
    class {
        observe() {}
        disconnect() {}
        unobserve() {}
    }
);

beforeEach(() => {
    vi.useFakeTimers();
    nextTurn.mockClear();
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

it.each([
    ['the DM', { isDM: true, isMyTurn: false }],
    ['the player whose turn it is', { isDM: false, isMyTurn: true }],
])('the dark of a maze does not end the turn for %s', (_who, viewer) => {
    const { wrapper } = fakeScene({ map: mazeMap({ dark: true }, 8, 6), ...viewer });

    render(<BattleScreen />, { wrapper });

    act(() => {
        vi.advanceTimersByTime(10_000);
    });

    expect(nextTurn).not.toHaveBeenCalled();
});
