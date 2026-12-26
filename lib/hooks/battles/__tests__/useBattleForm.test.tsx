// @vitest-environment happy-dom
import type { FormEvent, ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useBattleForm } from '../setup/useBattleForm';

const { createBattle, startBattle, push } = vi.hoisted(() => ({
    createBattle: vi.fn(),
    startBattle: vi.fn(),
    push: vi.fn(),
}));

vi.mock('@/lib/api/battles', async (orig) => ({
    ...(await orig<object>()),
    createBattle,
    startBattle,
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({ push, refresh: vi.fn() }),
}));
vi.mock('@/lib/hooks/common', () => ({
    useConfirm: () => vi.fn(),
    useNavigateFresh: () => push,
    useFormGuard: vi.fn(),
    useUnsavedChangesGuard: vi.fn(),
    useNotify: () => vi.fn(),
}));

function mount() {
    const client = new QueryClient();

    return renderHook(
        () =>
            useBattleForm({
                campaignId: 'c1',
                formData: {
                    name: 'Bridge',
                    description: '',
                    turnTimerSeconds: null,
                },
                participants: [{ id: 'h1', type: 'character', side: 'ally' }],
            }),
        {
            wrapper: ({ children }: { children: ReactNode }) => (
                <QueryClientProvider client={client}>
                    {children}
                </QueryClientProvider>
            ),
        }
    );
}

const submitEvent = () => ({ preventDefault: vi.fn() }) as unknown as FormEvent;

describe('useBattleForm, a new battle', () => {
    beforeEach(() => vi.clearAllMocks());

    it('stays busy while the created battle is starting and being opened', async () => {
        createBattle.mockResolvedValue({ id: 'b1' });
        startBattle.mockReturnValue(new Promise(() => {}));

        const { result } = mount();

        await act(async () =>
            result.current.actions.submit(submitEvent(), { start: true })
        );
        await waitFor(() => expect(startBattle).toHaveBeenCalled());
        await act(async () => new Promise((r) => setTimeout(r, 5)));

        expect(result.current.status.isSaving).toBe(true);

        await act(async () => result.current.actions.submit(submitEvent()));

        expect(createBattle).toHaveBeenCalledTimes(1);
    });

    it('two submits in one tick create one battle', async () => {
        createBattle.mockReturnValue(new Promise(() => {}));

        const { result } = mount();

        await act(async () => {
            result.current.actions.submit(submitEvent());
            result.current.actions.submit(submitEvent());
        });

        expect(createBattle).toHaveBeenCalledTimes(1);
    });

    it('a failed create can be tried again', async () => {
        createBattle
            .mockRejectedValueOnce(new Error('nope'))
            .mockResolvedValue({ id: 'b1' });

        const { result } = mount();

        await act(async () => result.current.actions.submit(submitEvent()));
        await waitFor(() => expect(result.current.status.isSaving).toBe(false));
        await act(async () => result.current.actions.submit(submitEvent()));

        await waitFor(() => expect(createBattle).toHaveBeenCalledTimes(2));
    });
});
