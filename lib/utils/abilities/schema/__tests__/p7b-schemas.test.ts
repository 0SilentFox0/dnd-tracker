import { describe, expect, it } from 'vitest';

import { EffectSchema, nestedEffects } from '..';

import { SpellEffectSchema } from '@/lib/utils/spells/model/schema';

const ok = (e: unknown) => EffectSchema.safeParse(e).success;

const note = { kind: 'note', text: 'x' };

const unconscious = {
    kind: 'applyCondition',
    condition: 'unconscious',
    duration: { rounds: 1 },
};

const grantAbility = (extra: object = {}) => ({
    kind: 'grantAbility',
    target: 'targets',
    duration: { rounds: 1 },
    ability: {
        id: 'g',
        name: 'Granted',
        trigger: { event: 'turnStart' },
        effects: [note],
    },
    ...extra,
});

describe('part 7b schemas: old rows stay valid', () => {
    it.each([
        {
            kind: 'randomOf',
            options: [
                { kind: 'heal', amount: '1d4' },
                { kind: 'heal', amount: '1d6' },
            ],
        },
        { kind: 'grantAction', extraActions: 1 },
        { kind: 'flag', flag: 'cunningAction' },
        { kind: 'flag', flag: 'saveDisadvantage', abilities: 'all' },
    ])('%j', (e) => expect(ok(e)).toBe(true));

    it('grantAbility without saveEnds/markers', () => {
        expect(SpellEffectSchema.safeParse(grantAbility()).success).toBe(true);
    });
});

describe('part 7b schemas: new rows', () => {
    it.each([
        { kind: 'forcedAction', action: 'halt', target: 'self' },
        {
            kind: 'breakConcentration',
            save: { ability: 'constitution' },
        },
        {
            kind: 'randomOf',
            weights: [1, 5, 2, 2],
            options: [note, note, note, note],
        },
        { kind: 'grantAction', extraActions: 1, only: ['attack1', 'dash'] },
        { kind: 'flag', flag: 'cunningAction', actions: ['dash'] },
        {
            kind: 'flag',
            flag: 'saveDisadvantage',
            abilities: ['constitution'],
            vsTags: ['concentration'],
        },
        {
            kind: 'when',
            if: { type: 'hpAtMost', who: 'eventTarget', amount: 20 },
            then: [unconscious],
            else: [{ kind: 'dealDamage', amount: '4d8', damageType: 'psychic' }],
        },
        { kind: 'applyCondition', condition: 'action_or_bonus', duration: { rounds: 1 } },
        { kind: 'applyCondition', condition: 'one_attack', duration: { rounds: 1 } },
    ])('%j', (e) => expect(ok(e)).toBe(true));

    it('grantAbility with saveEnds and markers', () => {
        expect(
            SpellEffectSchema.safeParse(
                grantAbility({
                    saveEnds: { ability: 'wisdom' },
                    markers: ['no_bonus_action', 'no_reaction'],
                })
            ).success
        ).toBe(true);
    });

    it('spell effects accept when and forcedAction', () => {
        expect(
            SpellEffectSchema.safeParse({
                kind: 'when',
                if: { type: 'hpAtMost', who: 'eventTarget', amount: 5 },
                then: [{ kind: 'forcedAction', action: 'flee' }],
            }).success
        ).toBe(true);
    });
});

describe('part 7b schemas: rejected', () => {
    it.each([
        ['weights of another length', { kind: 'randomOf', weights: [1], options: [note, note] }],
        ['zero weight', { kind: 'randomOf', weights: [0, 1], options: [note, note] }],
        ['only without extraActions', { kind: 'grantAction', refreshAction: true, only: ['dash'] }],
        ['unknown forced action', { kind: 'forcedAction', action: 'dance' }],
        [
            'empty then',
            { kind: 'when', if: { type: 'hpAtMost', who: 'self', amount: 5 }, then: [] },
        ],
        [
            'when inside when',
            {
                kind: 'when',
                if: { type: 'hpAtMost', who: 'self', amount: 5 },
                then: [
                    {
                        kind: 'when',
                        if: { type: 'hpAtMost', who: 'self', amount: 5 },
                        then: [note],
                    },
                ],
            },
        ],
        [
            'hpAtMost amount 0',
            {
                kind: 'when',
                if: { type: 'hpAtMost', who: 'self', amount: 0 },
                then: [note],
            },
        ],
    ])('%s', (_, e) => expect(ok(e)).toBe(false));
});

describe('nestedEffects', () => {
    it('randomOf returns its options', () => {
        const options = [note, note] as never;

        expect(nestedEffects({ kind: 'randomOf', options } as never)).toBe(
            options
        );
    });

    it('when returns then followed by else', () => {
        const e = {
            kind: 'when',
            if: { type: 'hpAtMost', who: 'self', amount: 5 },
            then: [note],
            else: [note, note],
        } as never;

        expect(nestedEffects(e)).toHaveLength(3);
    });

    it('other kinds return null', () => {
        expect(nestedEffects({ kind: 'dealDamage' })).toBeNull();
    });
});
