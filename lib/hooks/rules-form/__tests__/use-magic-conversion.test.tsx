// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useMagicConversion } from '../useMagicConversion';

vi.mock('@/lib/api/rules', () => ({
    previewMagicConversion: async () => ({
        conversion: { expected: 'h1' },
    }),
}));

describe('useMagicConversion', () => {
    it('gives up an earlier question when another is asked', async () => {
        const send = vi.fn(async () => ({}) as never);

        const { result } = renderHook(() => useMagicConversion('c', send));

        let first!: Promise<unknown>;

        let second!: Promise<unknown>;

        await act(async () => {
            first = result.current.write({});
        });
        await act(async () => {
            second = result.current.write({});
        });

        expect(await first).toBeNull();

        await act(async () => {
            result.current.request.confirm();
            await second;
        });

        expect(send).toHaveBeenCalledTimes(1);
        expect(send).toHaveBeenCalledWith({ conversion: 'h1', _base: undefined });
    });
});
