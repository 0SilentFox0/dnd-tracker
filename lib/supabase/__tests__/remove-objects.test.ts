import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { removeObjects } from '../remove-objects';

const remove = vi.fn();

const warn = vi.spyOn(console, 'warn');

beforeEach(() => {
    vi.stubEnv('STORAGE_DELETE', '');
    remove.mockReset().mockResolvedValue({ data: [], error: null });
    warn.mockReset().mockImplementation(() => {});
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('removeObjects', () => {
    it.each(['', 'preview', 'development'])(
        'deletes nothing and warns once when VERCEL_ENV is %j',
        async (env) => {
            vi.stubEnv('VERCEL_ENV', env);

            const { error } = await removeObjects({ remove }, ['a/1', 'a/2']);

            expect(error).toBeNull();
            expect(remove).not.toHaveBeenCalled();
            expect(warn).toHaveBeenCalledOnce();
        }
    );

    it.each([
        ['in production', { VERCEL_ENV: 'production' }],
        ['with a storage of its own', { STORAGE_DELETE: 'true' }],
    ])('deletes %s', async (_name, env) => {
        vi.stubEnv('VERCEL_ENV', '');
        for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);

        const failure = new Error('storage');

        remove.mockResolvedValue({ data: null, error: failure });

        expect((await removeObjects({ remove }, ['a/1'])).error).toBe(failure);
        expect(remove).toHaveBeenCalledWith(['a/1']);
        expect(warn).not.toHaveBeenCalled();
    });
});
