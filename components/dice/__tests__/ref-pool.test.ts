import { describe, expect, it, vi } from 'vitest';

import { createRefPool } from '../ref-pool';

describe('createRefPool', () => {
    it('shares a value per key and frees it when the last user releases', () => {
        const free = vi.fn();

        const pool = createRefPool<{ id: number }>(free);

        const create = vi.fn(() => ({ id: 1 }));

        const a = pool.acquire('k', create);

        const b = pool.acquire('k', create);

        expect(a).toBe(b);
        expect(create).toHaveBeenCalledTimes(1);

        pool.release('k');
        expect(free).not.toHaveBeenCalled();

        pool.release('k');
        expect(free).toHaveBeenCalledWith(a);
        expect(pool.size()).toBe(0);
    });

    it('keeps up to maxIdle released values and evicts the oldest beyond that', () => {
        const free = vi.fn();

        const pool = createRefPool<string>(free, 1);

        pool.acquire('a', () => 'A');
        pool.acquire('b', () => 'B');
        pool.release('a');
        pool.release('b');

        expect(free).toHaveBeenCalledTimes(1);
        expect(free).toHaveBeenCalledWith('A');
        expect(pool.acquire('b', () => 'new')).toBe('B');
    });

    it('a released key is rebuilt on the next acquire; extra releases are ignored', () => {
        const free = vi.fn();

        const pool = createRefPool<number>(free);

        pool.acquire('k', () => 1);
        pool.release('k');
        pool.release('k');
        expect(free).toHaveBeenCalledTimes(1);
        expect(pool.acquire('k', () => 2)).toBe(2);
    });

    it('clear frees every live value', () => {
        const free = vi.fn();

        const pool = createRefPool<number>(free);

        pool.acquire('a', () => 1);
        pool.acquire('b', () => 2);
        pool.clear();
        expect(free).toHaveBeenCalledTimes(2);
        expect(pool.size()).toBe(0);
    });
});
