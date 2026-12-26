import { describe, expect, it } from 'vitest';

import { validateCoreAction } from '../availability';
import { runBreakFree } from '../break-free';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ActiveEffect, BattleAttack, BattleParticipant } from '@/types/battle';

const SWORD: BattleAttack = {
    name: 'Sword',
    type: 'melee',
    attackBonus: 5,
    damageDice: '1d8',
    damageType: 'slashing',
};

const web = (over: Partial<NonNullable<ActiveEffect['breakable']>> = {}) =>
    makeEffect('web', {
        type: 'condition',
        effects: [
            { type: 'restrained', value: 1 },
            { type: 'disadvantage_attack', value: 1 },
        ],
        breakable: { ac: 10, hp: 5, vulnerable: ['fire'], immune: ['poison'], ...over },
    });

const hero = (effects: ActiveEffect[], attacks = [SWORD]): BattleParticipant => {
    const p = makeParticipant({ id: 'me', side: ParticipantSide.ALLY });

    return {
        ...p,
        battleData: { ...p.battleData, attacks, activeEffects: effects },
    };
};

const run = (me: BattleParticipant, rng: () => number) =>
    runBreakFree({ actor: me, participants: [me], rng, rules: DEFAULT_RULES });

const hpOf = (ps: BattleParticipant[]) =>
    ps[0].battleData.activeEffects.find((e) => e.breakable)?.breakable?.hp;

describe('breakFree availability', () => {
    it('is unavailable without a destructible restraint', () => {
        const me = hero([]);

        expect(
            validateCoreAction('breakFree', me, [me], null, DEFAULT_RULES)
        ).not.toBeNull();
    });

    it('is available to a restrained actor on itself', () => {
        const me = hero([web()]);

        expect(
            validateCoreAction('breakFree', me, [me], null, DEFAULT_RULES)
        ).toBeNull();
    });
});

describe('breakFree', () => {
    it('misses below the AC and leaves the web', () => {
        // d20 = 1 + floor(0.05 * 20) = 2, +5 = 7 < 10
        expect(hpOf(run(hero([web()]), seq(0.05)).participants)).toBe(5);
    });

    it('a hit wears the web down', () => {
        // restrained: d20s 11 and 16 -> 11, +5 = 16; d8 = 3
        const result = run(hero([web({ hp: 20 })]), seq(0.5, 0.75, 0.25));

        expect(hpOf(result.participants)).toBe(17);
    });

    it('destroying the web removes the restraint', () => {
        const result = run(hero([web({ hp: 3 })]), seq(0.5, 0.99));

        expect(result.participants[0].battleData.activeEffects).toEqual([]);
    });

    it('vulnerability doubles and immunity nulls the damage', () => {
        const fire = { ...SWORD, damageType: 'fire' };

        const poison = { ...SWORD, damageType: 'poison' };

        expect(
            hpOf(run(hero([web({ hp: 40 })], [fire]), seq(0.5, 0.5, 0.25)).participants)
        ).toBe(34);
        expect(
            hpOf(run(hero([web({ hp: 40 })], [poison]), seq(0.5, 0.99)).participants)
        ).toBe(40);
    });

    it('a natural 1 misses and a natural 20 hits regardless of AC', () => {
        expect(hpOf(run(hero([web({ ac: 5 })]), seq(0)).participants)).toBe(5);

        const crit = run(hero([web({ ac: 30, hp: 40 })]), seq(0.99, 0.99, 0.25));

        expect(hpOf(crit.participants)).toBe(29);
    });

    it('a restrained actor rolls with disadvantage: a natural 20 on one die is not enough', () => {
        const result = run(hero([web({ ac: 5, hp: 40 })]), seq(0.99, 0));

        expect(hpOf(result.participants)).toBe(40);
    });

    it('a free actor freeing an ally rolls a single d20', () => {
        const me = hero([]);

        const ally = { ...hero([web({ ac: 5, hp: 40 })]), basicInfo: { ...me.basicInfo, id: 'al' } };

        const result = runBreakFree({
            actor: me,
            participants: [me, ally],
            targetId: 'al',
            rng: seq(0.99, 0, 0.25),
            rules: DEFAULT_RULES,
        });

        const left = result.participants
            .find((p) => p.basicInfo.id === 'al')
            ?.battleData.activeEffects.find((e) => e.breakable)?.breakable?.hp;

        expect(left).toBeLessThan(40);
    });

    it('a critical hit doubles the dice but not the flat bonus', () => {
        const sword = { ...SWORD, damageDice: '1d8', damageBonus: 2 };

        const crit = run(hero([web({ ac: 30, hp: 40 })], [sword]), seq(0.99, 0.99, 0.25));

        expect(hpOf(crit.participants)).toBe(27);
    });

    it('the swing at the web spends what lasts one attack', () => {
        const once = makeEffect('once', { consumeOn: 'ownAttack' });

        const result = run(hero([web({ hp: 40 }), once]), seq(0.5));

        expect(
            result.participants[0].battleData.activeEffects.map((e) => e.id)
        ).toEqual(['web']);
    });
});
