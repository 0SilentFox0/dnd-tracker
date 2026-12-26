// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useSessionForm } from '../useSessionForm';

import type { WorldSession } from '@/types/campaign/world';

const api = vi.hoisted(() => ({ start: vi.fn(), update: vi.fn() }));

vi.mock('../useWorldSessions', () => ({
    useWorldSessions: () => ({
        list: { data: [] },
        start: { mutateOk: api.start, isPending: false },
        update: { mutateOk: api.update, isPending: false },
    }),
}));

const stored = {
    id: 's1',
    name: 'Session 1',
    description: 'Old notes',
    color: '#112233',
} as WorldSession;

const saveWithoutDescription = async (session?: WorldSession) => {
    const { result } = renderHook(() =>
        useSessionForm({ campaignId: 'c1', session, onDone: vi.fn() })
    );

    act(() => {
        result.current.fields.setName('Session 1');
        result.current.fields.setDescription(' ');
    });
    await act(() => result.current.submit());
};

describe('useSessionForm', () => {
    beforeEach(() => vi.clearAllMocks());

    it('stores a cleared description of a session as empty', async () => {
        await saveWithoutDescription(stored);

        expect(api.update).toHaveBeenCalledWith({
            id: 's1',
            data: { name: 'Session 1', description: '', color: '#112233' },
        });
    });

    it('starts a session without a description when none is typed', async () => {
        await saveWithoutDescription();

        expect(api.start.mock.calls[0][0].description).toBeUndefined();
    });
});
