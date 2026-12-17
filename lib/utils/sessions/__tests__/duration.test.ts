import { describe, expect, it } from 'vitest';

import { sessionMinutes, splitDuration } from '../duration';

describe('session duration', () => {
    it('rounds to minutes and never goes negative', () => {
        expect(
            sessionMinutes('2026-12-17T10:00:00Z', '2026-12-17T11:30:20Z')
        ).toBe(90);
        expect(
            sessionMinutes('2026-12-17T10:00:00Z', '2026-12-17T09:00:00Z')
        ).toBe(0);
    });

    it('splits minutes into hours and the remainder', () => {
        expect(splitDuration(135)).toEqual({ hours: 2, minutes: 15 });
        expect(splitDuration(45)).toEqual({ hours: 0, minutes: 45 });
    });
});
