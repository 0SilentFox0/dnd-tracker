// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { usePlanMessageToast } from '@/lib/hooks/battle/turn/usePlanMessageToast';
import type { BattleAction } from '@/types/battle-actions';

const action = (actionIndex: number, message: string): BattleAction =>
    ({
        actionIndex,
        isCancelled: false,
        log: [{ message, params: { text: 'Hi' } }],
    }) as unknown as BattleAction;

const text = () => 'Hi';

describe('usePlanMessageToast', () => {
    it('ignores history, toasts a new plan message for players', () => {
        const show = vi.fn();

        const { rerender } = renderHook(
            ({ log }) => usePlanMessageToast(log, false, show, text),
            { initialProps: { log: [action(1, 'battleLog.dm.planMessage')] } }
        );

        expect(show).not.toHaveBeenCalled();

        rerender({
            log: [
                action(1, 'battleLog.dm.planMessage'),
                action(2, 'battleLog.dm.planMessage'),
                action(3, 'battleLog.dm.planApplied'),
            ],
        });

        expect(show).toHaveBeenCalledTimes(1);
        expect(show).toHaveBeenCalledWith('Hi');
    });

    it('stays silent for the DM', () => {
        const show = vi.fn();

        const { rerender } = renderHook(
            ({ log }) => usePlanMessageToast(log, true, show, text),
            { initialProps: { log: [] as BattleAction[] } }
        );

        rerender({ log: [action(1, 'battleLog.dm.planMessage')] });

        expect(show).not.toHaveBeenCalled();
    });
});
