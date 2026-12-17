import { describe, expect, it, vi } from 'vitest';

import { createRetryingLoader } from '../retrying-loader';

describe('createRetryingLoader', () => {
    it('caches successes', async () => {
        const load = vi.fn().mockResolvedValue('img');

        const loader = createRetryingLoader(load);

        expect(await loader.get('a')).toBe('img');
        expect(await loader.get('a')).toBe('img');
        expect(load).toHaveBeenCalledTimes(1);
    });

    it('does not cache failures: retries after the backoff, which doubles', async () => {
        let t = 0;

        const load = vi.fn().mockRejectedValueOnce(new Error('x')).mockRejectedValueOnce(new Error('x')).mockResolvedValue('ok');

        const loader = createRetryingLoader(load, { baseMs: 1000, now: () => t });

        expect(await loader.get('a')).toBeNull();
        t = 500;
        expect(await loader.get('a')).toBeNull();
        expect(load).toHaveBeenCalledTimes(1);

        t = 1000;
        expect(await loader.get('a')).toBeNull();
        expect(load).toHaveBeenCalledTimes(2);

        t = 2500;
        expect(await loader.get('a')).toBeNull();
        expect(load).toHaveBeenCalledTimes(2);

        t = 3000;
        expect(await loader.get('a')).toBe('ok');
        expect(await loader.get('a')).toBe('ok');
        expect(load).toHaveBeenCalledTimes(3);
    });

    it('tracks keys independently', async () => {
        const load = vi.fn((k: string) => (k === 'bad' ? Promise.reject(new Error('x')) : Promise.resolve(k)));

        const loader = createRetryingLoader(load);

        expect(await loader.get('bad')).toBeNull();
        expect(await loader.get('good')).toBe('good');
    });
});
