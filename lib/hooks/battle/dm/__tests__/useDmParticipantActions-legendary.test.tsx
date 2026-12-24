// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, expectTypeOf, it } from 'vitest';

import {
    type DmParticipantActions,
    useDmParticipantActions,
} from '@/lib/hooks/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';

const noop = () => {};

describe('useDmParticipantActions: the window of a module tile', () => {
    it('opens for the participant in an active battle', () => {
        const { wrapper, gob } = fakeScene({ isDM: true });

        const { result } = renderHook(
            () => useDmParticipantActions({ onChangeHp: noop, onDone: noop }),
            { wrapper }
        );

        expect(result.current.toolDialog.target).toBeNull();

        act(() => result.current.row.onToolDialog?.(gob, 'pLegendary'));

        expect(result.current.toolDialog.target?.basicInfo.id).toBe('gob');
        expect(result.current.toolDialog.toolId).toBe('pLegendary');

        act(() => result.current.toolDialog.close());

        expect(result.current.toolDialog.target).toBeNull();
    });

    it('has nothing to open before the battle starts', () => {
        const { wrapper } = fakeScene({ isDM: true, status: 'prepared' });

        const { result } = renderHook(
            () => useDmParticipantActions({ onChangeHp: noop, onDone: noop }),
            { wrapper }
        );

        expect(result.current.row.onToolDialog).toBeUndefined();
    });
});

it('a module tool changes the system state through the participant mutation', () => {
    const { wrapper, value, gob } = fakeScene({ isDM: true });

    const { result } = renderHook(
        () => useDmParticipantActions({ onChangeHp: noop, onDone: noop }),
        { wrapper }
    );

    act(() => result.current.row.onSystemState?.(gob, { lairActive: true }));
    expect(value.actions.updateParticipant.mutate).toHaveBeenCalledWith({
        participantId: 'gob',
        data: { lairActive: true },
    });
});

it('before the battle starts a module tool has nothing to call', () => {
    const { wrapper } = fakeScene({ isDM: true, status: 'prepared' });

    const { result } = renderHook(
        () => useDmParticipantActions({ onChangeHp: noop, onDone: noop }),
        { wrapper }
    );

    expect(result.current.row.onSystemState).toBeUndefined();
});

it('a module tool cannot send the core fields of the patch', () => {
    expectTypeOf<
        Parameters<NonNullable<DmParticipantActions['onSystemState']>>[1]
    >().toEqualTypeOf<{ lairActive: boolean }>();
});
