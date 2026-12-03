// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ withdrawDraft: vi.fn() }));

const nav = vi.hoisted(() => ({ push: vi.fn() }));

const ui = vi.hoisted(() => ({
    confirm: vi.fn(async (o: { onConfirm?: () => Promise<unknown> }) => {
        await o.onConfirm?.();

        return true;
    }),
}));

vi.mock('@/lib/api/characters', () => api);
vi.mock('next/navigation', () => ({ useRouter: () => nav }));
vi.mock('@/lib/hooks/common', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useConfirm: () => ui.confirm,
}));

import { useWithdrawDraft } from '@/lib/hooks/characters';
import { characterKeys } from '@/lib/hooks/characters/keys';

describe('useWithdrawDraft', () => {
    it('confirms, deletes the draft, invalidates lists, drops the draft caches and leaves the page', async () => {
        api.withdrawDraft.mockResolvedValue({ success: true });

        const qc = new QueryClient();

        const spy = vi.spyOn(qc, 'invalidateQueries');

        qc.setQueryData(characterKeys.sheet('c', 'ch'), { id: 'ch' });
        qc.setQueryData(characterKeys.detail('c', 'ch'), { id: 'ch' });

        const wrapper = ({ children }: { children: ReactNode }) => (
            <QueryClientProvider client={qc}>{children}</QueryClientProvider>
        );

        const { result } = renderHook(() => useWithdrawDraft('c', 'ch'), {
            wrapper,
        });

        await act(() => result.current.withdraw());

        expect(ui.confirm).toHaveBeenCalledOnce();
        expect(api.withdrawDraft).toHaveBeenCalledWith('c', 'ch');
        expect(spy).toHaveBeenCalledWith(
            expect.objectContaining({ queryKey: characterKeys.lists('c') })
        );
        expect(spy).not.toHaveBeenCalledWith(
            expect.objectContaining({ queryKey: characterKeys.sheet('c') })
        );
        expect(qc.getQueryData(characterKeys.sheet('c', 'ch'))).toBeUndefined();
        expect(qc.getQueryData(characterKeys.detail('c', 'ch'))).toBeUndefined();
        expect(nav.push).toHaveBeenCalledWith('/campaigns/c/character');
    });
});
