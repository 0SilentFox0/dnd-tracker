// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ConfirmContext } from '@/lib/hooks/common';
import { useDeckEditor } from '@/lib/hooks/show/deck-editor/useDeckEditor';
import type { PuzzleSpec, SlideDeck } from '@/types/media/show';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/api/decks', () => ({
    saveDeck: vi.fn(),
    getDeck: vi.fn(),
    uploadSlideImage: vi.fn(),
}));

const uploaded = vi.hoisted(() =>
    vi.fn(async () => [
        { id: 'slide-new0001', imageUrl: 'https://x/new.webp' },
    ])
);

vi.mock('@/lib/hooks/show/slides/useSlideUpload', () => ({
    useSlideUpload: () => ({ upload: uploaded, progress: null }),
}));
vi.mock('@/lib/utils/common/browser/image-decode', () => ({
    imageSizeOf: async () => ({ width: 4000, height: 2000 }),
    loadImage: async () => ({ naturalWidth: 800, naturalHeight: 400 }),
}));

const deck: SlideDeck = {
    id: 'd1',
    title: 'T',
    scenarioPageId: null,
    updatedAt: '2026-01-01T00:00:00.000Z',
    slides: [
        {
            id: 'slide-0001',
            imageUrl: 'https://x/1.webp',
            title: 'A',
            caption: 'B',
            audience: ['p1'],
        },
        {
            id: 'slide-0002',
            kind: 'puzzle',
            imageUrl: 'https://x/2.webp',
            puzzle: {
                cut: 'classic',
                count: 24,
                seed: 1,
                imageWidth: 10,
                imageHeight: 10,
            },
        },
    ],
};

function setup() {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>
            <ConfirmContext.Provider value={async () => true}>
                {children}
            </ConfirmContext.Provider>
        </QueryClientProvider>
    );

    return renderHook(() => useDeckEditor('c1', deck), { wrapper });
}

describe('useDeckEditor.upload.replaceImage', () => {
    it('file on an image slide swaps only the image', async () => {
        const { result } = setup();

        await act(() =>
            result.current.upload.replaceImage(
                'slide-0001',
                new File(['x'], 'a.png', { type: 'image/png' })
            )
        );

        expect(result.current.draft.slides[0]).toEqual({
            ...deck.slides[0],
            imageUrl: 'https://x/new.webp',
        });
    });

    it('file on a puzzle slide also patches the puzzle size', async () => {
        const { result } = setup();

        await act(() =>
            result.current.upload.replaceImage(
                'slide-0002',
                new File(['x'], 'a.png', { type: 'image/png' })
            )
        );

        const s = result.current.draft.slides[1];

        expect(s.imageUrl).toBe('https://x/new.webp');
        expect(s.puzzle?.imageWidth).toBeGreaterThan(10);
        expect(
            (s.puzzle?.imageWidth ?? 0) / (s.puzzle?.imageHeight ?? 1)
        ).toBeCloseTo(2, 1);
    });

    it('a puzzle changed while the file was uploading keeps the change', async () => {
        const { result } = setup();

        let land = () => {};

        uploaded.mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    land = () =>
                        resolve([
                            {
                                id: 'slide-new0001',
                                imageUrl: 'https://x/new.webp',
                            },
                        ]);
                })
        );

        let run = Promise.resolve();

        act(() => {
            run = result.current.upload.replaceImage(
                'slide-0002',
                new File(['x'], 'a.png', { type: 'image/png' })
            );
        });
        act(() =>
            result.current.dispatch({
                type: 'update',
                id: 'slide-0002',
                patch: {
                    puzzle: { ...(deck.slides[1].puzzle as PuzzleSpec), count: 48 },
                },
            })
        );
        await act(async () => {
            land();
            await run;
        });

        const s = result.current.draft.slides[1];

        expect(s.puzzle?.count).toBe(48);
        expect(s.puzzle?.imageWidth).toBeGreaterThan(10);
    });

    it('url is trimmed', async () => {
        const { result } = setup();

        await act(() =>
            result.current.upload.replaceImage('slide-0001', ' https://y/z.png ')
        );

        expect(result.current.draft.slides[0].imageUrl).toBe('https://y/z.png');
    });
});
