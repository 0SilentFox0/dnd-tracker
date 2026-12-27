// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';
import { usePlayerTurn } from '@/lib/hooks/battle/turn/usePlayerTurn';
import { ACTION_BUDGETS_DEFAULTS } from '@/lib/utils/rules/action-budgets/defaults';

const [main, minor] = ACTION_BUDGETS_DEFAULTS.budgets;

describe('usePlayerTurn with action budgets', () => {
    it('names the actions left when the turn is ended early', async () => {
        const { me, wrapper, value, confirm } = fakeScene({
            confirmAnswer: false,
        });

        value.battle.rules = {
            ...value.battle.rules,
            actionBudgets: {
                ...ACTION_BUDGETS_DEFAULTS,
                mode: 'own',
                budgets: [{ ...main, perTurn: 2 }, minor],
            },
        };

        const { result } = renderHook(() => usePlayerTurn(me), { wrapper });

        await act(async () => result.current.actions.endTurn());

        expect(confirm).toHaveBeenCalledWith(
            expect.objectContaining({
                description: 'battle.notify.endTurnActionsLeft {"n":2}',
            })
        );
    });
});
