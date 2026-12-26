import { describe, expect, it } from 'vitest';

import { applyNaturalWeapons, grantedAttackOf } from '../natural-weapon';

import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { syncAllGrantedAttacks } from '@/lib/utils/battle/participant/sources/granted-attacks';
import { chosenSpellOnly } from '@/lib/utils/battle/spell/cast/effect-queries';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    type SpellEffect,
    SpellEffectSchema,
} from '@/lib/utils/spells/model/schema';

const spell = resolved(
    {
        id: 'as',
        name: 'Alter Self',
        trigger: { event: 'spellCast' },
        effects: [],
    } as never,
    { type: 'effect', id: 'as1', name: 'Alter Self' }
);

const naturalWeapon = {
    kind: 'naturalWeapon' as const,
    attack: {
        name: 'Natural Weapon',
        attackBonus: 0,
        damageDice: '1d6',
        damageType: 'bludgeoning',
        ability: 'spellcasting' as const,
        magical: true,
    },
    target: 'self' as const,
    duration: { rounds: 10 },
};

const alterSelf = [
    {
        kind: 'chooseOne',
        options: [
            {
                kind: 'grantAbility',
                ability: resolved({
                    trigger: { event: 'passive' },
                    effects: [{ kind: 'note', text: 'x' }],
                }),
                target: 'self',
                duration: { rounds: 10 },
            },
            naturalWeapon,
        ],
    },
] as unknown as SpellEffect[];

const cast = (optionIndex: number) => {
    const caster = makeParticipant({ id: 'c' });

    const flow = {
        ps: [
            {
                ...caster,
                spellcasting: { ...caster.spellcasting, spellAttackBonus: 6 },
            },
        ],
        messages: [],
        summons: [],
        ctx: { round: 1, rng: seq(0), rules: DEFAULT_RULES },
    };

    applyNaturalWeapons({
        flow,
        effects: alterSelf,
        casterId: 'c',
        targetIds: [],
        ability: spell,
        castId: 'cast1',
        round: 1,
        optionIndex,
    });

    return flow.ps[0];
};

describe('naturalWeapon', () => {
    it('chosenSpellOnly keeps the chosen naturalWeapon option', () => {
        expect(chosenSpellOnly(alterSelf, 1).map((e) => e.kind)).toEqual([
            'naturalWeapon',
        ]);
        expect(chosenSpellOnly(alterSelf, 0).map((e) => e.kind)).toEqual([
            'grantAbility',
        ]);
    });

    it('lends a timed attack to the caster when that option is chosen', () => {
        const p = cast(1);

        const attack = p.battleData.attacks.find(
            (a) => a.id === 'granted:cast1:0'
        );

        expect(attack).toMatchObject({
            name: 'Natural Weapon',
            type: 'melee',
            attackBonus: 6,
            properties: 'magical',
        });
        expect(p.battleData.activeEffects[0].grantedAttacks).toHaveLength(1);
    });

    it('is melee unless the attack says ranged, ignoring the range text', () => {
        const mk = (type?: 'ranged') =>
            grantedAttackOf(
                {
                    ...naturalWeapon,
                    attack: {
                        ...naturalWeapon.attack,
                        range: '10 ft',
                        ...(type && { type }),
                    },
                },
                makeParticipant({ id: 'c' }),
                DEFAULT_RULES,
                'g'
            ).type;

        expect(mk()).toBe('melee');
        expect(mk('ranged')).toBe('ranged');
    });

    it('adds nothing when the other option is chosen', () => {
        expect(
            cast(0).battleData.attacks.some((a) => a.id?.startsWith('granted:'))
        ).toBe(false);
    });

    it('removes the attack with the effect via the pipeline sync', () => {
        const p = cast(1);

        const [gone] = syncAllGrantedAttacks([
            { ...p, battleData: { ...p.battleData, activeEffects: [] } },
        ]);

        expect(
            gone.battleData.attacks.some((a) => a.id?.startsWith('granted:'))
        ).toBe(false);
    });

    it('accepts the effect in the spell schema, top level and in chooseOne', () => {
        expect(SpellEffectSchema.safeParse(naturalWeapon).success).toBe(true);
        expect(
            SpellEffectSchema.safeParse({
                kind: 'chooseOne',
                options: [{ kind: 'note', text: 'x' }, naturalWeapon],
            }).success
        ).toBe(true);
    });
});
