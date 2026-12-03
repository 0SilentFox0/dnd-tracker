import { describe, expect, it } from 'vitest';

import { attackBodySchema } from '@/lib/schemas/battles';

const base = { attackerId: 'r', targetId: 't', d20Roll: 15, damageRolls: [1] };

describe('attackBodySchema cunningStrike', () => {
    it('accepts known effects', () => {
        expect(
            attackBodySchema.parse({
                ...base,
                cunningStrike: ['trip', 'poison'],
            }).cunningStrike
        ).toEqual(['trip', 'poison']);
    });

    it('is optional', () => {
        expect(attackBodySchema.parse(base).cunningStrike).toBeUndefined();
    });

    it('rejects unknown effects and an empty list', () => {
        expect(
            attackBodySchema.safeParse({ ...base, cunningStrike: ['bogus'] })
                .success
        ).toBe(false);
        expect(
            attackBodySchema.safeParse({ ...base, cunningStrike: [] }).success
        ).toBe(false);
    });
});

describe('attackBodySchema targetSegmentId', () => {
    const seg = { attackerId: 'r', targetSegmentId: 'z:s0', d20Roll: 15 };

    it('accepts a segment alone', () => {
        expect(attackBodySchema.safeParse(seg).success).toBe(true);
    });

    it('rejects a segment together with a participant target', () => {
        expect(
            attackBodySchema.safeParse({ ...seg, targetId: 't' }).success
        ).toBe(false);
        expect(
            attackBodySchema.safeParse({ ...seg, targetIds: ['t'] }).success
        ).toBe(false);
    });
});
