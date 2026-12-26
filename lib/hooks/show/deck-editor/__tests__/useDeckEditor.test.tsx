// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useDeckEditor } from '../useDeckEditor';

import { ApiError } from '@/lib/api/client';
import { getDeck, saveDeck } from '@/lib/api/decks';
import { ConfirmContext } from '@/lib/hooks/common';
import { showKeys } from '@/lib/hooks/show/keys';
import type { SlideDeck } from '@/types/media/show';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/api/decks', () => ({
    saveDeck: vi.fn(),
    getDeck: vi.fn(),
    getDecks: vi.fn(),
    createDeck: vi.fn(),
    deleteDeck: vi.fn(),
    uploadSlideImage: vi.fn(),
}));

const slide = (n: number) => ({
    id: `slide-000${n}`,
    imageUrl: `https://x/${n}.webp`,
});

const deck = (updatedAt: string, slides = [slide(1)]): SlideDeck => ({
    id: 'd1',
    title: 'Таверна',
    scenarioPageId: null,
    slides,
    updatedAt,
});

const T1 = '2026-01-01T00:00:00.000Z';

const T2 = '2026-01-02T00:00:00.000Z';

const T3 = '2026-01-03T00:00:00.000Z';

const conflict = () => new ApiError('Набір змінено', 409, '/decks/d1');

function setup(initial = deck(T1), answer = true) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    // a "no" is the cancel button; closing the window without it is covered in the shared save table
    const notify = vi.fn(async (question: { onCancel?: () => void }) => {
        if (!answer) question.onCancel?.();

        return answer;
    });

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>
            <ConfirmContext.Provider value={notify}>
                {children}
            </ConfirmContext.Provider>
        </QueryClientProvider>
    );

    return {
        client,
        notify,
        ...renderHook(() => useDeckEditor('c1', initial), { wrapper }),
    };
}

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('useDeckEditor', () => {
    it('зберігає з expectedUpdatedAt, а наступне збереження бере новий updatedAt', async () => {
        vi.mocked(saveDeck)
            .mockResolvedValueOnce(deck(T2, [slide(1)]))
            .mockResolvedValueOnce(deck(T3, [slide(1)]));

        const { result } = setup();

        act(() => result.current.dispatch({ type: 'rename', title: 'Нова' }));

        let ok = false;

        await act(async () => void (ok = await result.current.save()));
        expect(ok).toBe(true);
        expect(vi.mocked(saveDeck).mock.calls[0][2]).toMatchObject({
            expectedUpdatedAt: T1,
        });

        act(() => result.current.dispatch({ type: 'rename', title: 'Ще' }));
        await act(async () => void (await result.current.save()));
        expect(vi.mocked(saveDeck).mock.calls[1][2]).toMatchObject({
            expectedUpdatedAt: T2,
        });
    });

    it('epoch bumps on a conflict adopt and not on a successful save', async () => {
        vi.mocked(saveDeck).mockResolvedValueOnce(deck(T2, [slide(1)]));

        const { result } = setup();

        act(() => result.current.dispatch({ type: 'rename', title: 'Нова' }));
        await act(async () => void (await result.current.save()));

        expect(result.current.revision).toBe(1);
        expect(result.current.epoch).toBe(0);

        vi.mocked(saveDeck).mockRejectedValueOnce(conflict());
        vi.mocked(getDeck).mockResolvedValueOnce(deck(T3, [slide(2)]));

        await act(async () => void (await result.current.save()));

        expect(result.current.epoch).toBe(1);
    });

    it('помилка збереження — false', async () => {
        vi.mocked(saveDeck).mockRejectedValueOnce(new Error('Набір змінено'));

        const { result } = setup();

        act(() => result.current.dispatch({ type: 'rename', title: 'Нова' }));

        let ok = true;

        await act(async () => void (ok = await result.current.save()));
        expect(ok).toBe(false);
        expect(result.current.dirty).toBe(true);
    });

    it('новіший набір із сервера чистить чернетку, але не затирає незбережені правки', async () => {
        const { result, client } = setup();

        act(() =>
            client.setQueryData(
                showKeys.deck('c1', 'd1'),
                deck(T2, [slide(1), slide(2)])
            )
        );
        await waitFor(() =>
            expect(result.current.draft.slides).toHaveLength(2)
        );
        expect(result.current.dirty).toBe(false);

        act(() => result.current.dispatch({ type: 'rename', title: 'Моя' }));
        act(() =>
            client.setQueryData(showKeys.deck('c1', 'd1'), deck(T3, [slide(3)]))
        );

        expect(result.current.draft.title).toBe('Моя');
        expect(result.current.draft.slides).toHaveLength(2);
    });

    it('правки під час збереження не губляться і лишаються незбереженими; дзеркальний URL переходить у незмінений слайд', async () => {
        let resolve: (d: SlideDeck) => void = () => undefined;

        vi.mocked(saveDeck).mockReturnValueOnce(
            new Promise((r) => (resolve = r))
        );

        const { result } = setup();

        act(() => result.current.dispatch({ type: 'rename', title: 'Нова' }));

        let pending: Promise<boolean> = Promise.resolve(false);

        act(() => void (pending = result.current.save()));
        act(() =>
            result.current.dispatch({
                type: 'update',
                id: 'slide-0001',
                patch: { caption: 'Ніч' },
            })
        );

        await act(async () => {
            resolve({
                ...deck(T2, [
                    { id: 'slide-0001', imageUrl: 'https://store/1.webp' },
                ]),
                title: 'Нова',
            });
            await pending;
        });

        expect(result.current.draft).toEqual({
            title: 'Нова',
            slides: [
                {
                    id: 'slide-0001',
                    imageUrl: 'https://store/1.webp',
                    caption: 'Ніч',
                },
            ],
        });
        expect(result.current.dirty).toBe(true);

        act(() =>
            result.current.dispatch({
                type: 'update',
                id: 'slide-0001',
                patch: { caption: undefined },
            })
        );
        expect(result.current.dirty).toBe(false);
    });

    it('правка, повернута вручну, — не dirty', () => {
        const { result } = setup();

        act(() => result.current.dispatch({ type: 'rename', title: 'Нова' }));
        expect(result.current.dirty).toBe(true);
        act(() =>
            result.current.dispatch({ type: 'rename', title: 'Таверна' })
        );
        expect(result.current.dirty).toBe(false);
    });

    it('409 без власних правок — тихо береться версія сервера', async () => {
        vi.mocked(saveDeck).mockRejectedValueOnce(conflict());
        vi.mocked(getDeck).mockResolvedValueOnce(deck(T2, [slide(2)]));

        const { result, notify } = setup();

        let ok = false;

        await act(async () => void (ok = await result.current.save()));
        expect(ok).toBe(true);
        expect(notify).not.toHaveBeenCalled();
        expect(result.current.draft.slides).toEqual([slide(2)]);
        expect(result.current.dirty).toBe(false);
    });

    it('409 з правками, «так» — один повтор поверх свіжого updatedAt', async () => {
        vi.mocked(saveDeck)
            .mockRejectedValueOnce(conflict())
            .mockResolvedValueOnce({ ...deck(T3), title: 'Моя' });
        vi.mocked(getDeck).mockResolvedValueOnce(deck(T2, [slide(2)]));

        const { result, notify } = setup();

        act(() => result.current.dispatch({ type: 'rename', title: 'Моя' }));

        let ok = false;

        await act(async () => void (ok = await result.current.save()));
        expect(ok).toBe(true);
        expect(notify).toHaveBeenCalledWith(
            expect.objectContaining({ title: 'show.conflict.title' })
        );
        expect(vi.mocked(saveDeck).mock.calls[1][2]).toEqual({
            title: 'Моя',
            slides: [slide(1)],
            expectedUpdatedAt: T2,
        });
        expect(result.current.dirty).toBe(false);
    });

    it('409 з правками, «ні» — правки відкинуто, версія сервера, повідомлення', async () => {
        vi.mocked(saveDeck).mockRejectedValueOnce(conflict());
        vi.mocked(getDeck).mockResolvedValueOnce(deck(T2, [slide(2)]));

        const { result, notify } = setup(deck(T1), false);

        act(() => result.current.dispatch({ type: 'rename', title: 'Моя' }));

        let ok = true;

        await act(async () => void (ok = await result.current.save()));
        expect(ok).toBe(false);
        expect(saveDeck).toHaveBeenCalledTimes(1);
        expect(notify).toHaveBeenCalledTimes(2);
        expect(result.current.draft).toEqual({
            title: 'Таверна',
            slides: [slide(2)],
        });
        expect(result.current.dirty).toBe(false);
    });
});

describe('useDeckEditor saving', () => {
    it('a save refreshes the cached deck and the list, and reports saving meanwhile', async () => {
        let resolve: (d: SlideDeck) => void = () => undefined;

        vi.mocked(saveDeck).mockReturnValueOnce(new Promise((r) => (resolve = r)));

        const { result, client } = setup();

        const invalidate = vi.spyOn(client, 'invalidateQueries');

        act(() => result.current.dispatch({ type: 'rename', title: 'New' }));

        let pending: Promise<boolean> = Promise.resolve(false);

        act(() => void (pending = result.current.save()));
        await waitFor(() => expect(result.current.saving).toBe(true));

        const fresh = { ...deck(T2), title: 'New' };

        await act(async () => {
            resolve(fresh);
            await pending;
        });
        await waitFor(() => expect(result.current.saving).toBe(false));
        expect(client.getQueryData(showKeys.deck('c1', 'd1'))).toEqual(fresh);
        expect(invalidate).toHaveBeenCalledWith({ queryKey: showKeys.decks('c1') });
    });

    it('after a failed retry the next save starts from the fresh version', async () => {
        vi.mocked(saveDeck).mockRejectedValueOnce(conflict()).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ ...deck(T3), title: 'Mine' });
        vi.mocked(getDeck).mockResolvedValueOnce(deck(T2, [slide(2)]));

        const { result, notify } = setup();

        act(() => result.current.dispatch({ type: 'rename', title: 'Mine' }));

        let ok = true;

        await act(async () => void (ok = await result.current.save()));
        expect(ok).toBe(false);
        expect(notify).toHaveBeenCalledTimes(2);
        expect(result.current.draft.title).toBe('Mine');
        expect(result.current.dirty).toBe(true);
        expect(result.current.epoch).toBe(0);

        await act(async () => void (ok = await result.current.save()));
        expect(ok).toBe(true);
        expect(vi.mocked(saveDeck).mock.calls[2][2]).toMatchObject({ title: 'Mine', expectedUpdatedAt: T2 });
        expect(result.current.dirty).toBe(false);
    });

    it('the page asks before it is left only while there are unsaved changes', () => {
        const { result, unmount } = setup();

        const leaving = () => {
            const e = new Event('beforeunload', { cancelable: true });

            window.dispatchEvent(e);

            return e.defaultPrevented;
        };

        expect(leaving()).toBe(false);

        act(() => result.current.dispatch({ type: 'rename', title: 'New' }));
        expect(leaving()).toBe(true);

        unmount();
        expect(leaving()).toBe(false);
    });
});

describe('useDeckEditor addText', () => {
    it('adds a text slide and returns its id', () => {
        const { result } = setup();

        let id = '';

        act(() => {
            id = result.current.upload.addText();
        });

        const added = result.current.draft.slides.at(-1);

        expect(added).toMatchObject({ id, kind: 'text' });
        expect(added?.imageUrl).toBeUndefined();
        expect(added?.text).toBeTruthy();
    });
});
