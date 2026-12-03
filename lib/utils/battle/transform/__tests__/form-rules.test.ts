import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    formAllowed,
    formFor,
    formLimit,
    formsAllowedForAll,
} from '@/lib/utils/battle/transform/form-rules';
import {
    SpellDefinitionSchema,
    type TransformEffect,
} from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

const withAbilities = (
    level: number,
    over: Partial<BattleParticipant['abilities']> = {}
): BattleParticipant => {
    const p = makeParticipant({ id: 'x', level });

    return { ...p, abilities: { ...p.abilities, ...over } };
};

const fx = (over: Partial<TransformEffect>): TransformEffect => ({
    kind: 'transform',
    revertAtZero: true,
    duration: { rounds: 5 },
    ...over,
});

describe('formAllowed', () => {
    const caster = withAbilities(9);

    const target = withAbilities(3);

    it('keeps the legacy beast pick limited by the target level', () => {
        const e = fx({ pick: { creatureType: 'beast' } });

        expect(
            formAllowed(
                e,
                { id: 'a', cr: 2, creatureType: 'Beast' },
                caster,
                target
            )
        ).toBe(true);
        expect(
            formAllowed(
                e,
                { id: 'a', cr: 4, creatureType: 'beast' },
                caster,
                target
            )
        ).toBe(false);
        expect(
            formAllowed(
                e,
                { id: 'a', cr: 1, creatureType: 'undead' },
                caster,
                target
            )
        ).toBe(false);
    });

    it('honours an explicit maxCr and casterLevel', () => {
        const form = { id: 'a', cr: 4, creatureType: 'beast' };

        expect(
            formAllowed(fx({ pick: { maxCr: 4 } }), form, caster, target)
        ).toBe(true);
        expect(
            formAllowed(fx({ pick: { maxCr: 3 } }), form, caster, target)
        ).toBe(false);
        expect(
            formLimit(fx({ pick: { maxCr: 'casterLevel' } }), caster, target)
        ).toBe(9);
        expect(
            formLimit(fx({ pick: { maxCr: 'targetLevel' } }), caster, target)
        ).toBe(3);
    });

    it('accepts any creature type when pick has none', () => {
        expect(
            formAllowed(
                fx({ pick: { maxCr: 5 } }),
                { id: 'a', cr: 1, creatureType: 'dragon' },
                caster,
                target
            )
        ).toBe(true);
    });

    it('limits options to the menu', () => {
        const e = fx({ options: ['a', 'b'] });

        expect(formAllowed(e, { id: 'a' }, caster, target)).toBe(true);
        expect(formAllowed(e, { id: 'z' }, caster, target)).toBe(false);
    });
});

describe('formFor', () => {
    it('reads pickedIds per target and falls back to unitId or pickedId', () => {
        const per = fx({ options: ['a', 'b'], perTarget: true });

        expect(
            formFor(per, 't1', { pickedIds: { t1: 'a' }, pickedId: 'b' })
        ).toBe('a');
        expect(formFor(per, 't2', { pickedIds: { t1: 'a' } })).toBeUndefined();
        expect(formFor(fx({ unitId: 'u' }), 't1', { pickedId: 'p' })).toBe('u');
        expect(formFor(fx({ pick: {} }), 't1', { pickedId: 'p' })).toBe('p');
    });
});

describe('transform schema', () => {
    const base = {
        dice: 0,
        cost: 'action',
        concentration: false,
        targeting: { kind: 'enemy', range: 30 },
        resolution: { kind: 'auto' },
        raceModifiers: [],
    };

    const parse = (effect: unknown) =>
        SpellDefinitionSchema.safeParse({ ...base, effects: [effect] }).success;

    it('validates options/unitId and perTarget', () => {
        const e = {
            kind: 'transform',
            revertAtZero: true,
            duration: { rounds: 5 },
        };

        expect(parse({ ...e, options: ['a', 'b'] })).toBe(true);
        expect(parse({ ...e, options: ['a', 'b'], unitId: 'a' })).toBe(false);
        expect(parse({ ...e, options: ['a'] })).toBe(false);
        expect(parse({ ...e, perTarget: true })).toBe(false);
        expect(
            parse({ ...e, perTarget: true, pick: { maxCr: 'casterLevel' } })
        ).toBe(true);
        expect(parse({ ...e, unitId: 'a', hpMode: 'tempHp' })).toBe(true);
        expect(parse({ ...e, unitId: 'a', perTarget: true })).toBe(false);
    });
});

describe('formsAllowedForAll', () => {
    it('keeps only forms every target may take', () => {
        const e = fx({ pick: { creatureType: 'beast' } });

        const forms = [
            { id: 'a', cr: 1, creatureType: 'beast' },
            { id: 'b', cr: 3, creatureType: 'beast' },
        ];

        expect(
            formsAllowedForAll(e, forms, withAbilities(9), [
                withAbilities(3),
                withAbilities(1),
            ]).map((f) => f.id)
        ).toEqual(['a']);
    });
});
