import { describe, expect, it } from 'vitest';

import { distToSegment, nearestOnSegment } from '../segment';

describe('distToSegment', () => {
    it('measures to the line between the ends and to the nearer end beyond them', () => {
        expect(distToSegment(5, 3, 0, 0, 10, 0)).toBe(3);
        expect(distToSegment(-3, 4, 0, 0, 10, 0)).toBe(5);
        expect(distToSegment(13, 4, 0, 0, 10, 0)).toBe(5);
    });

    it('measures to the point when both ends are the same', () => {
        expect(distToSegment(4, 5, 1, 1, 1, 1)).toBe(5);
        expect(nearestOnSegment(4, 5, 1, 1, 1, 1)).toBe(0);
    });
});
