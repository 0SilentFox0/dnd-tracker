// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useCopySlides } from '../useCopySlides';

import { copySlides } from '@/lib/api/decks';
import { showKeys } from '@/lib/hooks/show/keys';

vi.mock('@/lib/api/decks', () => ({ copySlides: vi.fn() }));

const notify = vi.fn();

vi.mock('@/lib/hooks/common', () => ({ useNotify: () => notify }));

function setup() {
    const client = new QueryClient();

    const spy = vi.spyOn(client, 'invalidateQueries');

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    return { spy, ...renderHook(() => useCopySlides('c1'), { wrapper }) };
}

describe('useCopySlides', () => {
    it('invalidates decks and the target deck, returns true', async () => {
        vi.mocked(copySlides).mockResolvedValueOnce({} as never);

        const { result, spy } = setup();

        let ok = false;

        await act(
            async () =>
                void (ok = await result.current.copy('d2', {
                    fromDeckId: 'd1',
                    slideIds: ['slide-0001'],
                }))
        );

        expect(ok).toBe(true);
        expect(spy).toHaveBeenCalledWith({ queryKey: showKeys.decks('c1') });
        expect(spy).toHaveBeenCalledWith({
            queryKey: showKeys.deck('c1', 'd2'),
        });
    });

    it('notifies and returns false on error', async () => {
        vi.mocked(copySlides).mockRejectedValueOnce(new Error('boom'));

        const { result } = setup();

        let ok = true;

        await act(
            async () =>
                void (ok = await result.current.copy('d2', {
                    fromDeckId: 'd1',
                    slideIds: ['slide-0001'],
                }))
        );

        expect(ok).toBe(false);
        expect(notify).toHaveBeenCalled();
    });
});
