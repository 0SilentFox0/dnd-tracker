import { describe, expect, it } from 'vitest';

import { ChoicesBodySchema } from '@/systems/d20/rules/choices/schema';

const feats = (source: string) =>
    ChoicesBodySchema.safeParse({ feats: [{ id: 'f1', source }] }).success;

describe('ChoicesBodySchema', () => {
    it('refuses a body with nothing to save', () =>
        expect(ChoicesBodySchema.safeParse({}).error?.issues[0].message).toBe(
            'choices.validation.nothingToSave'
        ));

    it('takes origin feats, never feats of a class', () => {
        expect(feats('origin')).toBe(true);
        expect(feats('class')).toBe(false);
    });
});
