import { vi } from 'vitest';

import type { BattleSceneValue } from '@/lib/hooks/battle/types';

export function withSceneDefaults(
    value: Partial<BattleSceneValue>
): BattleSceneValue {
    return {
        actions: {},
        intents: {},
        dialogs: {
            awaitingDm: { open: false, setOpen: vi.fn() },
            resultScreen: { open: false, setOpen: vi.fn() },
        },
        connection: 'connected',
        playerView: { available: false, enabled: false, toggle: vi.fn() },
        selectedId: null,
        toast: { message: null, show: vi.fn(), dismiss: vi.fn() },
        result: { fx: null, show: vi.fn() },
        log: { open: false, focus: null, show: vi.fn(), close: vi.fn() },
        logHistory: { canLoadEarlier: false, isLoading: false },
        ...value,
    } as unknown as BattleSceneValue;
}
