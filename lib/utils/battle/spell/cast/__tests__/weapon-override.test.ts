import { describe, expect, it } from 'vitest';

import { applyWeaponOverrides } from '../weapon-override';

import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { WeaponOverrideEffect } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

const druid = (level = 5): BattleParticipant => {
    const p = makeParticipant({ id: 'c', level });

    return {
        ...p,
        abilities: {
            ...p.abilities,
            damageModel: '5e',
            modifiers: { ...p.abilities.modifiers, wisdom: 3 },
        },
        spellcasting: {
            ...p.spellcasting,
            spellcastingAbility: 'wisdom' as const,
        },
    };
};

const ability = resolved(
    {
        id: 's',
        name: 'Spell',
        trigger: { event: 'spellCast' },
        effects: [],
    } as never,
    { type: 'effect', id: 's1', name: 'Spell' }
);

const cast = (
    effect: Partial<WeaponOverrideEffect>,
    over: {
        caster?: BattleParticipant;
        spellLevel?: number;
        slot?: number;
    } = {}
) => {
    const caster = over.caster ?? druid();

    const ally = makeParticipant({ id: 'a' });

    const { participants } = applyWeaponOverrides({
        participants: [caster, ally],
        caster,
        targetIds: ['a'],
        effects: [
            {
                kind: 'weaponOverride',
                target: 'targets',
                duration: { rounds: 10 },
                appliesTo: 'all',
                ...effect,
            },
        ],
        spell: { level: over.spellLevel ?? 0 },
        ability,
        castLevel: over.slot ?? over.spellLevel ?? 0,
        round: 1,
        rules: DEFAULT_RULES,
        rng: seq(0),
    });

    return (
        participants.find((p) => p.basicInfo.id === 'a')?.battleData
            .activeEffects ?? []
    );
};

describe('applyWeaponOverrides', () => {
    it('freezes Shillelagh by caster tier and spellcasting ability', () => {
        const caster = druid(5);

        const { participants } = applyWeaponOverrides({
            participants: [caster],
            caster,
            targetIds: [],
            effects: [
                {
                    kind: 'weaponOverride',
                    target: 'self',
                    duration: { rounds: 10 },
                    appliesTo: 'melee',
                    ability: 'spellcasting',
                    die: ['1d8', '1d10', '1d12', '2d6'],
                },
            ],
            spell: { level: 0 },
            ability,
            castLevel: 0,
            round: 1,
            rules: DEFAULT_RULES,
        });

        expect(
            participants[0].battleData.activeEffects[0].weaponOverride
        ).toEqual({ appliesTo: 'melee', ability: 'wisdom', die: '1d10' });
    });

    it('freezes extraDamageType by tier', () => {
        expect(
            cast(
                { extraDice: ['', '1d6', '1d6', '1d6'], extraDamageType: 'radiant' },
                { caster: druid(5) }
            )[0].weaponOverride
        ).toEqual({
            appliesTo: 'all',
            extraDice: '1d6',
            extraDamageType: 'radiant',
        });
    });

    it('scales Magic Weapon bonuses on an ally by upcast steps', () => {
        const bonus = (slot: number) =>
            cast(
                { attackBonus: 1, damageBonus: 1, upcastEvery: 2 },
                { spellLevel: 2, slot }
            )[0].weaponOverride;

        expect(bonus(2)).toMatchObject({ attackBonus: 1, damageBonus: 1 });
        expect(bonus(4)).toMatchObject({ attackBonus: 2, damageBonus: 2 });
        expect(bonus(6)).toMatchObject({ attackBonus: 3, damageBonus: 3 });
    });

    it('marks a consumeOnUse override as spent on the next own attack', () => {
        const [fx] = cast({ consumeOnUse: true, magical: true });

        expect(fx.consumeOn).toBe('ownAttack');
        expect(fx.weaponOverride?.magical).toBe(true);
    });

    it('does not set fields the effect leaves out', () => {
        expect(cast({})[0].weaponOverride).toEqual({ appliesTo: 'all' });
    });
});
