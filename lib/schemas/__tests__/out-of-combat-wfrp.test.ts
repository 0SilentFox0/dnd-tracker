import { describe, expect, it } from 'vitest';

import {
    resourcesEditSchema,
    restSchema,
    sheetRollSchema,
} from '@/lib/schemas/characters/out-of-combat';

describe('out-of-combat wfrp schemas', () => {
    it('accepts both test variants and leaves the difficulty to the system', () => {
        expect(
            sheetRollSchema.parse({ kind: 'test', characteristic: 'ws' })
        ).toEqual({ kind: 'test', characteristic: 'ws' });
        expect(
            sheetRollSchema.parse({
                kind: 'test',
                skill: 'melee',
                spec: 'flail',
                difficulty: 'hard',
            })
        ).toEqual({
            kind: 'test',
            skill: 'melee',
            spec: 'flail',
            difficulty: 'hard',
        });
    });

    it('rejects useInspiration with test and bad keys', () => {
        expect(
            sheetRollSchema.safeParse({
                kind: 'test',
                characteristic: 'ws',
                useInspiration: true,
            }).success
        ).toBe(false);
        expect(
            sheetRollSchema.safeParse({
                kind: 'test',
                characteristic: 'x'.repeat(41),
            }).success
        ).toBe(false);
    });

    it('d20 variants still parse', () => {
        expect(
            sheetRollSchema.safeParse({ kind: 'save', ability: 'wisdom' })
                .success
        ).toBe(true);
    });

    it('rest accepts session', () => {
        expect(
            restSchema.safeParse({ kind: 'session', characterIds: ['a'] })
                .success
        ).toBe(true);
    });

    it('pools accept 0..99 here; each pool bound is enforced by the handler', () => {
        expect(
            resourcesEditSchema.safeParse({ pools: { fortune: 3 } }).success
        ).toBe(true);
        expect(
            resourcesEditSchema.safeParse({ pools: { fortune: 100 } }).success
        ).toBe(false);
    });
});
