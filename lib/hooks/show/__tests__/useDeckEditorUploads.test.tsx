// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConfirmContext } from '@/lib/hooks/common';
import { useDeckEditor } from '@/lib/hooks/show/deck-editor/useDeckEditor';
import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import type { SlideDeck } from '@/types/media/show';

enableRealIntl();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/api/decks', () => ({ saveDeck: vi.fn(), getDeck: vi.fn(), uploadSlideImage: vi.fn() }));

const mocks = vi.hoisted(() => ({
    upload: vi.fn(async (files: File[]) => files.map((f) => ({ id: `slide-${f.name}`, imageUrl: `https://x/${f.name}.webp` }))),
    size: vi.fn(async () => ({ width: 4000, height: 2000 })),
    load: vi.fn(async () => ({ naturalWidth: 800, naturalHeight: 400 })),
}));

vi.mock('@/lib/hooks/show/slides/useSlideUpload', () => ({ useSlideUpload: () => ({ upload: mocks.upload, progress: null }) }));
vi.mock('@/lib/utils/common/browser/image-decode', () => ({ imageSizeOf: mocks.size, loadImage: mocks.load }));

const puzzle = { cut: 'organic' as const, count: 12, seed: 7, imageWidth: 10, imageHeight: 10 };

const deck: SlideDeck = {
    id: 'd1',
    title: 'T',
    scenarioPageId: null,
    updatedAt: '2026-01-01T00:00:00.000Z',
    slides: [{ id: 'slide-0001', kind: 'puzzle', imageUrl: 'https://x/1.webp', puzzle }],
};

function setup() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    const notify = vi.fn(async () => true);

    const wrapper = ({ children }: { children: ReactNode }) => (
        <IntlWrapper>
            <QueryClientProvider client={client}>
                <ConfirmContext.Provider value={notify}>{children}</ConfirmContext.Provider>
            </QueryClientProvider>
        </IntlWrapper>
    );

    return { notify, ...renderHook(() => useDeckEditor('c1', deck), { wrapper }) };
}

const png = (name = 'a') => new File(['x'], name, { type: 'image/png' });

const ico = new File(['x'], 'a.ico', { type: 'image/x-icon' });

afterEach(() => vi.clearAllMocks());

describe('useDeckEditor uploads', () => {
    it('adds the uploaded files in one step', async () => {
        const { result } = setup();

        await act(() => result.current.upload.addFiles([png('a'), png('b')]));

        expect(result.current.draft.slides.map((s) => s.id)).toEqual(['slide-0001', 'slide-a', 'slide-b']);
        expect(result.current.dirty).toBe(true);
    });

    it('a puzzle remembers the size of the shrunk image', async () => {
        const { result } = setup();

        await act(() => result.current.upload.addPuzzle(png()));

        expect(result.current.draft.slides[1]).toMatchObject({
            id: 'slide-a',
            kind: 'puzzle',
            imageUrl: 'https://x/a.webp',
            puzzle: { cut: 'classic', count: 24, imageWidth: 1920, imageHeight: 960 },
        });
    });

    it('a puzzle is refused for a wrong format, and rejects when the image cannot be read', async () => {
        const { result, notify } = setup();

        await act(() => result.current.upload.addPuzzle(ico));
        expect(notify).toHaveBeenCalledTimes(1);

        mocks.size.mockRejectedValueOnce(new Error('broken'));
        await expect(result.current.upload.addPuzzle(png())).rejects.toThrow('broken');
        expect(mocks.upload).not.toHaveBeenCalled();
        expect(result.current.dirty).toBe(false);
    });

    it('a puzzle whose upload failed adds nothing', async () => {
        const { result } = setup();

        mocks.upload.mockResolvedValueOnce([]);
        await act(() => result.current.upload.addPuzzle(png()));

        expect(result.current.dirty).toBe(false);
    });

    it('a link is trimmed', () => {
        const { result } = setup();

        act(() => result.current.upload.addUrl(' https://y/z.png '));

        expect(result.current.draft.slides[1].imageUrl).toBe('https://y/z.png');
    });

    it('an overlay answers with its address and proportions, or null with a notice', async () => {
        const { result, notify } = setup();

        const { uploadOverlay } = result.current.upload;

        expect(await uploadOverlay(png())).toEqual({ url: 'https://x/a.webp', aspect: 2 });
        expect(notify).not.toHaveBeenCalled();

        expect(await uploadOverlay(ico)).toBeNull();
        expect(notify).toHaveBeenCalledTimes(1);

        mocks.size.mockRejectedValueOnce(new Error('broken'));
        expect(await uploadOverlay(png())).toBeNull();
        expect(notify).toHaveBeenCalledTimes(2);

        mocks.upload.mockResolvedValueOnce([]);
        expect(await uploadOverlay(png())).toBeNull();
        expect(notify).toHaveBeenCalledTimes(2);
        expect(result.current.dirty).toBe(false);
    });

    it('a puzzle image replaced by a link takes the size of the loaded image', async () => {
        const { result } = setup();

        await act(() => result.current.upload.replaceImage('slide-0001', 'https://y/z.png'));

        expect(result.current.draft.slides[0]).toMatchObject({ imageUrl: 'https://y/z.png', puzzle: { ...puzzle, imageWidth: 800, imageHeight: 400 } });
        expect(mocks.upload).not.toHaveBeenCalled();
    });

    it('a replacement that cannot be read, is empty or has no slide changes nothing', async () => {
        const { result, notify } = setup();

        mocks.load.mockRejectedValueOnce(new Error('broken'));
        await act(() => result.current.upload.replaceImage('slide-0001', 'https://y/z.png'));
        expect(notify).toHaveBeenCalledTimes(1);

        await act(() => result.current.upload.replaceImage('slide-0001', '  '));
        mocks.upload.mockResolvedValueOnce([]);
        await act(() => result.current.upload.replaceImage('slide-0001', png()));
        await act(() => result.current.upload.replaceImage('gone', png()));

        expect(notify).toHaveBeenCalledTimes(1);
        expect(mocks.upload).toHaveBeenCalledTimes(1);
        expect(result.current.dirty).toBe(false);
    });

    it('the callbacks keep their identity while the title is typed', () => {
        const { result } = setup();

        const before = result.current;

        act(() => result.current.dispatch({ type: 'rename', title: 'New' }));

        const { upload, dispatch } = result.current;

        expect(dispatch).toBe(before.dispatch);
        for (const key of ['addFiles', 'addPuzzle', 'addUrl', 'addText', 'uploadOverlay', 'replaceImage'] as const)
            expect(upload[key], key).toBe(before.upload[key]);
    });
});
