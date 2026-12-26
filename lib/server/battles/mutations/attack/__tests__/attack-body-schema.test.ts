import { describe, expect, it } from 'vitest';

import { attackBodySchema } from '@/lib/schemas/battle/battles';

const base = { attackerId: 'r', targetId: 't', d20Roll: 15, damageRolls: [1] };

describe('attackBodySchema riders', () => {
    it('accepts known effects', () => {
        expect(
            attackBodySchema.parse({
                ...base,
                riders: ['trip', 'poison'],
            }).riders
        ).toEqual(['trip', 'poison']);
    });

    it('is optional', () => {
        expect(attackBodySchema.parse(base).riders).toBeUndefined();
    });

    it('rejects unknown effects and an empty list', () => {
        expect(
            attackBodySchema.safeParse({ ...base, riders: ['bogus'] })
                .success
        ).toBe(false);
        expect(
            attackBodySchema.safeParse({ ...base, riders: [] }).success
        ).toBe(false);
    });
});

describe('attackBodySchema old field names', () => {
    it('reads the names that open tabs still send', () => {
        expect(
            attackBodySchema.parse({
                ...base,
                offHand: true,
                useInspiration: true,
                cunningStrike: ['trip'],
            })
        ).toEqual({
            ...base,
            secondary: true,
            rerollToken: true,
            riders: ['trip'],
            endTurn: false,
        });
    });

    it('checks the values under the old names too', () => {
        expect(
            attackBodySchema.safeParse({ ...base, cunningStrike: ['bogus'] })
                .success
        ).toBe(false);
    });

    it('keeps the current name when both are sent', () => {
        expect(
            attackBodySchema.parse({
                ...base,
                offHand: true,
                secondary: false,
            }).secondary
        ).toBe(false);
    });

    it.each([null, [], 'x'])('still rejects %j', (raw) => {
        expect(attackBodySchema.safeParse(raw).success).toBe(false);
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
