import { describe, expect, it } from 'vitest';

import { SpellEffectSchema } from '@/lib/utils/spells/model/schema';

const grant = (id: string) => ({
    kind: 'grantAbility',
    target: 'targets',
    duration: { rounds: 5 },
    ability: {
        id,
        name: id,
        trigger: { event: 'turnEnd' },
        effects: [
            { kind: 'changeScale', scale: 'courage', op: 'add', amount: 1 },
        ],
    },
});

describe('chooseOne with grantAbility options', () => {
    it('accepts two grantAbility options', () => {
        const r = SpellEffectSchema.safeParse({
            kind: 'chooseOne',
            options: [grant('a'), grant('b')],
        });

        expect(r.success).toBe(true);
    });

    it('accepts a mix of grantAbility and plain effects', () => {
        const r = SpellEffectSchema.safeParse({
            kind: 'chooseOne',
            options: [grant('a'), { kind: 'heal', amount: 5 }],
        });

        expect(r.success).toBe(true);
    });

    it('rejects a single option', () => {
        const r = SpellEffectSchema.safeParse({
            kind: 'chooseOne',
            options: [grant('a')],
        });

        expect(r.success).toBe(false);
    });

    it('still runs the grantAbility refinements inside options', () => {
        const r = SpellEffectSchema.safeParse({
            kind: 'chooseOne',
            options: [{ ...grant('a'), useCasterDc: true }, grant('b')],
        });

        expect(r.success).toBe(false);
    });
});
