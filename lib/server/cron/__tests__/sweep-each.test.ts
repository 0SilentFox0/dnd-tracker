import { describe, expect, it, vi } from 'vitest';

import { sweepEach } from '../sweep-each';

describe('sweepEach', () => {
    it('starts no further owner once the run gave up on it', async () => {
        const abort = new AbortController();

        const sweep = vi.fn(async () => {
            abort.abort();

            return { deleted: 1 };
        });

        await expect(
            sweepEach(['a', 'b'], sweep, '[test]', abort.signal)
        ).rejects.toThrow();
        expect(sweep).toHaveBeenCalledExactlyOnceWith('a', {
            signal: abort.signal,
        });
    });
});
