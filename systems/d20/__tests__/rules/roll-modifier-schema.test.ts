import { describe, expect, it } from 'vitest';

import { allowedEffectKinds } from '@/lib/utils/abilities/editor';
import { describeEffect } from '@/lib/utils/abilities/registry/effects';
import {
    isEffectInComposition,
    isEffectInSystem,
} from '@/lib/utils/abilities/registry/effects/ownership';
import { SYSTEM_EFFECT_OWNERSHIP } from '@/lib/utils/abilities/registry/effects/system-rows';
import { AbilitySchema } from '@/lib/utils/abilities/schema';
import { RollModifierSchema } from '@/systems/d20/rules/ability-effects';

const ok = (e: object) =>
    RollModifierSchema.safeParse({ kind: 'rollModifier', ...e }).success;

describe('rollModifier schema', () => {
    it.each([
        ['GWF', { roll: 'damage', mode: 'floor', min: 3 }],
        ['Savage', { roll: 'damage', mode: 'keepHigher' }],
        ['Peerless', { roll: 'attack', mode: 'missToHit', maxMiss: 5 }],
        [
            'Improve Fate',
            { roll: 'd20', mode: 'addDice', dice: '2d4', rangeFeet: 60 },
        ],
        ['reroll save', { roll: 'save', mode: 'reroll', below: 2 }],
    ])('accepts %s', (_, e) => expect(ok(e)).toBe(true));

    it.each([
        ['reroll on attack', { roll: 'attack', mode: 'reroll', below: 2 }],
        ['floor on save', { roll: 'save', mode: 'floor', min: 3 }],
        [
            'missToHit on damage',
            { roll: 'damage', mode: 'missToHit', maxMiss: 2 },
        ],
        [
            'addDice with a modifier',
            { roll: 'd20', mode: 'addDice', dice: '2d4+1' },
        ],
        ['floor without min', { roll: 'damage', mode: 'floor' }],
        ['addDice without dice', { roll: 'd20', mode: 'addDice' }],
        ['foreign mode field', { roll: 'damage', mode: 'keepHigher', min: 3 }],
    ])('rejects %s', (_, e) => expect(ok(e)).toBe(false));

    it('reports reroll on attack with its own message', () => {
        const r = RollModifierSchema.safeParse({
            kind: 'rollModifier',
            roll: 'attack',
            mode: 'reroll',
            below: 2,
        });

        expect(r.error?.issues[0].message).toBe(
            'abilities.validation.rollModRerollAttack'
        );
    });
});

describe('rollModifier registration', () => {
    const effect = { kind: 'rollModifier' };

    it('is owned by d20', () => {
        expect(SYSTEM_EFFECT_OWNERSHIP.kinds.rollModifier).toBe('d20');

        expect(
            isEffectInSystem(effect, { key: 'd20' }, SYSTEM_EFFECT_OWNERSHIP)
        ).toBe(true);

        expect(
            isEffectInSystem(effect, { key: 'wfrp' }, SYSTEM_EFFECT_OWNERSHIP)
        ).toBe(false);
    });

    it('is not offered to a wfrp composition for a passive', () => {
        const kinds = allowedEffectKinds({ event: 'passive' });

        const wfrp = { base: 'wfrp', modules: [] };

        expect(kinds).toContain('rollModifier');

        expect(
            kinds.filter((kind) =>
                isEffectInComposition({ kind }, wfrp, SYSTEM_EFFECT_OWNERSHIP)
            )
        ).not.toContain('rollModifier');
    });

    it('accepts a limited passive', () => {
        const r = AbilitySchema.safeParse({
            id: 'a1',
            name: 'Savage',
            trigger: { event: 'passive' },
            limits: { perTurn: 1 },
            effects: [
                { kind: 'rollModifier', roll: 'damage', mode: 'keepHigher' },
            ],
        });

        expect(r.success).toBe(true);
    });

    it('describes without a raw summary key', () => {
        const segs = describeEffect({
            kind: 'rollModifier',
            roll: 'damage',
            mode: 'floor',
            min: 3,
        } as never);

        expect(JSON.stringify(segs)).toContain(
            'summary.effects.rollModifier.floor'
        );
    });
});
