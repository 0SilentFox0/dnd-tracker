import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { inputJsonSchema } from '@/lib/server/content/schema/json-schema';
import { RulesetPatchSchema } from '@/lib/utils/rules/schema';

describe('a patch from before the ready mechanics', () => {
    it.each(['opportunityAttacks', 'retaliation'])(
        'loses actions.%s and keeps the rest',
        (key) => {
            expect(
                RulesetPatchSchema.parse({
                    actions: { enabled: true, [key]: false },
                })
            ).toEqual({ actions: { enabled: true } });
        }
    );

    it('loses the section the courage scale replaced', () => {
        expect(
            RulesetPatchSchema.parse({
                morale: { enabled: false, max: 3 },
                items: { enabled: true },
            })
        ).toEqual({ items: { enabled: true } });
    });

    it('still refuses a key nobody ever had', () => {
        expect(
            RulesetPatchSchema.safeParse({ actions: { nothing: true } }).success
        ).toBe(false);
        expect(RulesetPatchSchema.safeParse({ nothing: {} }).success).toBe(
            false
        );
    });

    it('is described to tools as before', () => {
        expect(inputJsonSchema(RulesetPatchSchema)).toMatchObject({
            type: 'object',
            additionalProperties: false,
            properties: { actions: expect.anything() },
        });
    });
});
