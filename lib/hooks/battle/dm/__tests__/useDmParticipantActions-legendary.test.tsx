// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, expectTypeOf, it } from 'vitest';

import {
    type DmParticipantActions,
    useDmParticipantActions,
} from '@/lib/hooks/battle';
import { fakeScene } from '@/lib/hooks/battle/__tests__/fake-scene';

const noop = () => {};

describe('useDmParticipantActions: легендарна дія', () => {
    it('активний бій — onLegendary відкриває діалог для учасника', () => {
        const { wrapper, gob } = fakeScene({ isDM: true });

        const { result } = renderHook(
            () => useDmParticipantActions({ onChangeHp: noop, onDone: noop }),
            { wrapper }
        );

        expect(result.current.legendary.target).toBeNull();

        act(() => result.current.row.onLegendary?.(gob));

        expect(result.current.legendary.target?.basicInfo.id).toBe('gob');

        act(() => result.current.legendary.close());

        expect(result.current.legendary.target).toBeNull();
    });

    it('підготовлений бій — без onLegendary', () => {
        const { wrapper } = fakeScene({ isDM: true, status: 'prepared' });

        const { result } = renderHook(
            () => useDmParticipantActions({ onChangeHp: noop, onDone: noop }),
            { wrapper }
        );

        expect(result.current.row.onLegendary).toBeUndefined();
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
