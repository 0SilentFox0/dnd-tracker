import { afterEach, describe, expect, it, vi } from 'vitest';

import { asNetworkError, readableMessage, setNetworkNotice } from '../network-error';

import { ApiError, request } from '@/lib/api/client';

describe('a request that never reached the server', () => {
    afterEach(() => {
        vi.unstubAllGlobals();
        setNetworkNotice(null);
    });

    const failing = (error: Error) => vi.stubGlobal('fetch', vi.fn().mockRejectedValue(error));

    it('carries the notice in place of the browser text, and is not a refusal', async () => {
        setNetworkNotice('no link');
        failing(new TypeError('Failed to fetch'));

        const error = await request('/api/x').catch((e: unknown) => e);

        expect(error).toMatchObject({ name: 'NetworkError', message: 'no link' });
        expect(error).toBeInstanceOf(TypeError);
        expect(error).not.toBeInstanceOf(ApiError);
    });

    it('leaves an abort as it is', async () => {
        setNetworkNotice('no link');

        const abort = new DOMException('aborted', 'AbortError');

        failing(abort);

        await expect(request('/api/x')).rejects.toBe(abort);
    });

    it('reads the same from an upload error and from a bare message', () => {
        setNetworkNotice('no link');

        for (const raw of ['Failed to fetch', 'Load failed', 'NetworkError when attempting to fetch resource.']) {
            expect(asNetworkError(new Error(raw)).message).toBe('no link');
            expect(readableMessage(raw)).toBe('no link');
        }

        const other = new Error('The object exceeded the maximum allowed size');

        expect(asNetworkError(other)).toBe(other);
    });
});
