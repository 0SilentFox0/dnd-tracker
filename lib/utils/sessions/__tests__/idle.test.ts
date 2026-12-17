import { describe, expect, it } from 'vitest';

import { isSessionIdle } from '../idle';

const at = (min: number) => new Date(Date.UTC(2026, 0, 1, 12, min));

describe('isSessionIdle', () => {
    it('is idle at exactly 15 minutes', () => {
        expect(isSessionIdle(at(0), at(15))).toBe(true);
    });

    it('is not idle just under 15 minutes', () => {
        expect(isSessionIdle(at(0), new Date(at(15).getTime() - 1))).toBe(false);
    });

    it('is idle well past 15 minutes', () => {
        expect(isSessionIdle(at(0), at(90))).toBe(true);
    });
});
