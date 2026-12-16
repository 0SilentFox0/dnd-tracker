// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useShowLive } from '../useShowLive';

import { ApiError } from '@/lib/api/client';

const api = vi.hoisted(() => ({
    sendShow: vi.fn(),
    postShowEphemeral: vi.fn(),
}));

vi.mock('@/lib/api/show', () => api);

vi.mock('next-intl', () => ({ useTranslations: () => (k: string) => k }));

const setup = () => {
    const queryClient = new QueryClient();

    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
            {children}
        </QueryClientProvider>
    );

    const hook = renderHook(
        () =>
            useShowLive(
                'c1',
                { slideId: 'slide-aaaa', deckId: 'd1' },
                vi.fn()
            ),
        { wrapper }
    );

    return { invalidate, ...hook };
};

describe('useShowLive', () => {
    beforeEach(() => {
        api.sendShow.mockReset();
        api.postShowEphemeral.mockReset().mockResolvedValue(undefined);
    });

    it('два toggle йдуть послідовно', async () => {
        let release: (v: unknown) => void = () => {};

        api.sendShow
            .mockImplementationOnce(
                () => new Promise((r) => (release = r))
            )
            .mockResolvedValue({ show: null });

        const { result } = setup();

        act(() => {
            result.current.toggle('l1', true);
            result.current.toggle('l1', false);
        });

        await vi.waitFor(() => expect(api.sendShow).toHaveBeenCalledTimes(1));
        expect(api.sendShow.mock.calls[0][1]).toMatchObject({ on: true });

        await act(async () => release({ show: null }));

        await vi.waitFor(() => expect(api.sendShow).toHaveBeenCalledTimes(2));
        expect(api.sendShow.mock.calls[1][1]).toMatchObject({ on: false });
    });

    it('422 slideLayerNotFound інвалідує колоду', async () => {
        api.sendShow.mockRejectedValue(
            new ApiError('x', 422, '/u', {}, 'errors.slideLayerNotFound')
        );

        const { result, invalidate } = setup();

        act(() => result.current.toggle('l1', true));

        await vi.waitFor(() =>
            expect(invalidate).toHaveBeenCalledWith({
                queryKey: ['show-deck', 'c1', 'd1'],
            })
        );
    });

    it('retries a live command once on 409 without a toast', async () => {
        api.sendShow
            .mockRejectedValueOnce(new ApiError('x', 409, '/u', {}))
            .mockResolvedValue({ show: null });

        const onFailure = vi.fn();

        const queryClient = new QueryClient();

        const { result } = renderHook(
            () => useShowLive('c1', { slideId: 'slide-aaaa', deckId: 'd1' }, onFailure),
            {
                wrapper: ({ children }: { children: ReactNode }) => (
                    <QueryClientProvider client={queryClient}>
                        {children}
                    </QueryClientProvider>
                ),
            }
        );

        act(() => result.current.toggle('l1', true));

        await vi.waitFor(() => expect(api.sendShow).toHaveBeenCalledTimes(2));
        expect(onFailure).not.toHaveBeenCalled();
    });

    it('strike постить ефемерну подію', () => {
        const { result } = setup();

        act(() => result.current.strike('layer1'));

        expect(api.postShowEphemeral).toHaveBeenCalledWith('c1', {
            type: 'strike',
            slideId: 'slide-aaaa',
            layerId: 'layer1',
        });
    });
});
