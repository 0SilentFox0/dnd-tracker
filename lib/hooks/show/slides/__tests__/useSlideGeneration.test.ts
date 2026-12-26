// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useSlideGeneration } from '../useSlideGeneration';

const gen = vi.hoisted(() => ({ generate: vi.fn(), discard: vi.fn() }));

vi.mock('../useGenerateSlide', () => ({
    useGenerateSlide: () => ({
        providers: [{ provider: 'openai', models: [{ id: 'm' }] }],
        hasInstructions: false,
        pending: false,
        error: null,
        reset: vi.fn(),
        ...gen,
    }),
}));

describe('useSlideGeneration', () => {
    it('a picture that arrives after the editor is gone is thrown away', async () => {
        let land = () => {};

        gen.generate.mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    land = () => resolve('https://x/late.webp');
                })
        );

        const { result, unmount } = renderHook(() =>
            useSlideGeneration('c1', {
                onOpenChange: vi.fn(),
                onAdd: vi.fn(),
            })
        );

        let run = Promise.resolve();

        act(() => {
            run = result.current.run();
        });
        unmount();
        land();
        await run;

        expect(gen.discard).toHaveBeenCalledWith('https://x/late.webp');
    });
});
