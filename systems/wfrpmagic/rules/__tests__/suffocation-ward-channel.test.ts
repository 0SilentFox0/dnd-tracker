import { describe, expect, it } from 'vitest';

import { caster } from './fixtures';

import spells from '@/data/templates/grim-d100/spells.json';
import { CombatStatus } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { applyDamageConsequences } from '@/lib/utils/battle/damage/consequences';
import { mulberry32 } from '@/lib/utils/common/rng';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import type { SpellPowerSource } from '@/lib/utils/rules/systems/types';
import type { SpellMagic } from '@/lib/utils/spells/model/schema';
import { wfrpSuffocateTurnStart } from '@/systems/wfrp/rules/conditions/suffocate';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { ACTION_SLOT, ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import { wfrpState } from '@/systems/wfrp/rules/state';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import { attackWardSource, wardRoll } from '@/systems/wfrp/rules/traits/size';
import { WFRP_MAGIC } from '@/systems/wfrpmagic/rules';
import { magicState } from '@/systems/wfrpmagic/rules/state';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const canon = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const dataOf = (slug: string) =>
    (
        spells as {
            slug: string;
            casting: { magic: SpellMagic };
            spellEffects: { kind: string; ability?: { effects: unknown[] } }[];
        }[]
    ).find((s) => s.slug === slug)!;

const grantOf = (slug: string) =>
    dataOf(slug).spellEffects.find((e) => e.kind === 'grantAbility')!.ability!
        .effects;

const victim = (hp: number, effects: unknown[] = []): BattleParticipant => {
    const base = caster();

    const p = makeParticipant({
        id: 'v',
        hp,
        maxHp: 20,
        abilities: effects.length ? [trait(effects)] : [],
    });

    return {
        ...p,
        abilities: { ...p.abilities, system: base.abilities.system },
    } as BattleParticipant;
};

const turnStart = (p: BattleParticipant) =>
    wfrpSuffocateTurnStart({
        participants: [p],
        id: 'v',
        round: 2,
        rng: mulberry32(1),
        rules: canon,
        applyDamage: applyDamageConsequences,
    });

describe('E-SUF suffocation', () => {
    const suffocating = [{ kind: 'wfrpSuffocate' }];

    it('costs 1 Wound at the start of the turn', () => {
        const r = turnStart(victim(5, suffocating));

        expect(r.participants[0].combatStats.currentHp).toBe(4);
        expect(r.downed).toBeFalsy();
    });

    it('at 0 Wounds drops unconscious and starts a death timer of TB rounds', () => {
        const r = turnStart(victim(1, suffocating));

        const p = r.participants[0];

        expect(p.combatStats.currentHp).toBe(0);
        expect(p.combatStats.status).toBe(CombatStatus.UNCONSCIOUS);
        expect(wfrpState(p).dyingRounds).toBeGreaterThan(0);
        expect(r.downed).toBe(true);
    });

    it('an ended effect costs nothing', () => {
        const p = victim(5);

        expect(turnStart(p).participants[0].combatStats.currentHp).toBe(5);
    });

    it('throttling-dark and ore-wrench grant the suffocation, ore-wrench also +1 AP', () => {
        expect(grantOf('throttling-dark')).toContainEqual({
            kind: 'wfrpSuffocate',
        });
        expect(
            dataOf('ore-wrench')
                .spellEffects.filter((e) => e.kind === 'grantAbility')
                .flatMap((e) => e.ability!.effects)
        ).toEqual(
            expect.arrayContaining([
                { kind: 'wfrpArmour', head: 1, body: 1, arm: 1, leg: 1 },
                { kind: 'wfrpSuffocate' },
            ])
        );
    });
});

describe('E-WARD fire ward', () => {
    const mantle = grantOf('cinder-mantle');

    const warded = () => victim(30, mantle);

    const spell = (damageType: string, magic: SpellMagic): SpellPowerSource => ({
        name: 'Bolt',
        definition: {
            casting: { magic },
            effects: [{ kind: 'dealDamage', damageType }],
        },
    });

    const arcane: SpellMagic = { cn: 5, kind: 'arcane', overcast: null };

    const soak = (damageType: string) =>
        WFRP_MAGIC.soakSpellDamage?.({
            caster: caster(),
            target: warded(),
            amount: 8,
            spell: spell(damageType, arcane),
            castDetails: ACTION_SLOT.write({ cast: { sl: 1, roll: 50 } as never }),
            rules: canon,
            rng: () => 0.99,
        });

    it('stops a fire spell (d10 = 10 beats Ward 7)', () => {
        expect(soak('fire')?.amount).toBe(0);
    });

    it('does not stop a non-fire magic spell', () => {
        expect(soak('magic')?.amount).toBeGreaterThan(0);
    });

    it('stops fire breath but not an acid breath', () => {
        const breath = (kind: string) =>
            ({
                type: 'ranged',
                properties: [],
                system: ATTACK_SLOT.write({ qualities: [], flaws: [], breath: kind } as never),
            }) as unknown as BattleAttack;

        const fire = wardRoll(warded(), () => 0.99, attackWardSource(breath('fire')));

        expect(fire?.saved).toBe(true);
        expect(
            wardRoll(warded(), () => 0.99, attackWardSource(breath('acid')))
        ).toBeNull();
    });
});

describe('E-CHAN soul-draw channel gain', () => {
    const drawing = dataOf('soul-draw');

    const spell = (): SpellPowerSource => ({
        name: 'Soul Draw',
        definition: {
            casting: { magic: drawing.casting.magic },
            effects: drawing.spellEffects as never,
        },
    });

    const soak = (amount: number) =>
        WFRP_MAGIC.soakSpellDamage?.({
            caster: caster(),
            target: victim(30),
            amount,
            spell: spell(),
            castDetails: ACTION_SLOT.write({ cast: { sl: 1, roll: 50 } as never }),
            rules: canon,
            rng: () => 0.01,
        });

    it('banks 1 SL per 2 Wounds dealt in the caster pool', () => {
        const r = soak(10);

        expect(r?.amount).toBeGreaterThanOrEqual(4);

        const me = caster({ channelledSl: 1 });

        expect(
            magicState(r!.attackerUpdate!(me)).channelledSl
        ).toBe(1 + Math.floor(r!.amount / 2));
    });

    it('1 Wound banks nothing', () => {
        expect(soak(1)?.attackerUpdate).toBeUndefined();
    });

    it('clamps the pool at the channelling maximum', () => {
        const r = soak(60);

        expect(
            magicState(r!.attackerUpdate!(caster({ channelledSl: 9 })))
                .channelledSl
        ).toBe(10);
    });
});
