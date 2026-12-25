import { describe, expect, it } from 'vitest';

import { MinQueue } from '../min-queue';

const drain = (queue: MinQueue) => {
    const out: number[] = [];

    while (queue.size > 0) out.push(queue.pop());

    return out;
};

describe('MinQueue', () => {
    it('gives the smallest cost first and the earlier push on a tie', () => {
        const queue = new MinQueue();

        for (const [cost, value] of [[2, 10], [1, 30], [2, 5], [1, 20], [0, 99]]) queue.push(cost, value);

        expect(drain(queue)).toEqual([99, 30, 20, 10, 5]);
    });

    it('breaks ties by the given key', () => {
        const queue = new MinQueue();

        for (const value of [8, 3, 9, 1]) queue.push(1, value, value);

        queue.push(0, 50, 50);

        expect(drain(queue)).toEqual([50, 1, 3, 8, 9]);
    });

    it('orders many entries with pushes between pops', () => {
        const queue = new MinQueue();

        const left: [number, number][] = [];

        let state = 1;

        for (let i = 0; i < 600; i++) {
            state = (state * 48271) % 2147483647;
            queue.push(state % 17, i);
            left.push([state % 17, i]);

            if (i % 3 === 2) {
                left.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
                expect(queue.pop()).toBe(left.shift()![1]);
            }
        }

        expect(drain(queue)).toEqual(left.sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, v]) => v));
    });
});
