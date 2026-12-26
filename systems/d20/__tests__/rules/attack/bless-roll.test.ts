import { describe, expect, it } from 'vitest';

import { AttackType } from '@/lib/constants/battle';
import { seq } from '@/lib/utils/abilities/__tests__/fixtures';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import {
    createMockParticipant,
    grantPassive,
} from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { calculateAttackRoll } from '@/systems/d20/rules/attack/roll';
import { rollSave } from '@/systems/d20/rules/saves/roll-save';
import type { BattleAttack } from '@/types/battle';

const SWORD: BattleAttack = {
    id: 's',
    name: 'Sword',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d6',
    damageType: 'slashing',
};

const effect = (e: object) => e as StaticEffect;

const roll = (d20: number, extra: StaticEffect[], rng?: () => number) => {
    const a = createMockParticipant();

    return calculateAttackRoll(a, SWORD, d20, undefined, undefined, {
        participants: [a],
        extra,
        rules: DEFAULT_RULES,
        rng,
    });
};

const bless = effect({ kind: 'modifyStat', stat: 'attackBonus', roll: '1d4' });

describe('rolled attack bonus', () => {
    it('adds a fresh die to every attack', () => {
        const rng = seq(0.99, 0);

        const plain = roll(10, []);

        const first = roll(10, [bless], rng);

        const second = roll(10, [bless], rng);

        expect(first.bonusDice?.[0].value).toBe(4);
        expect(second.bonusDice?.[0].value).toBe(1);
        expect(first.totalAttackValue).toBe(plain.totalAttackValue + 4);
        expect(second.totalAttackValue).toBe(plain.totalAttackValue + 1);
        expect(first.attackBonus).toBe(plain.attackBonus);
    });

    it('still rolls the bonus die when the d20 is preset by the client', () => {
        const r = roll(15, [bless], seq(0.5));

        expect(r.chosenD20).toBe(15);
        expect(r.bonusDice).toHaveLength(1);
    });

    it('a negative die subtracts', () => {
        const bane = effect({
            kind: 'modifyStat',
            stat: 'attackBonus',
            roll: '-1d4',
        });

        const plain = roll(10, []);

        expect(roll(10, [bane], seq(0.99)).totalAttackValue).toBe(
            plain.totalAttackValue - 4
        );
    });

    it('without rng the average is used and nothing throws', () => {
        const r = roll(10, [bless]);

        expect(r.bonusDice).toBeUndefined();
        expect(r.totalAttackValue).toBe(roll(10, []).totalAttackValue + 2);
    });

    it('entries without roll change nothing', () => {
        expect(roll(10, []).bonusDice).toBeUndefined();
    });
});

describe('rolled saving throw bonus', () => {
    it('reports the die and adds it to the total', () => {
        const target = grantPassive(createMockParticipant(), [
            effect({ kind: 'modifyStat', stat: 'savingThrow', roll: '1d4' }),
        ]);

        const input = {
            target,
            ability: 'wisdom' as const,
            participants: [target],
            rules: DEFAULT_RULES,
            presetRoll: 10,
            vsSpell: false,
            source: { creatureType: undefined, conditions: [] },
        };

        const base = rollSave({ ...input, rng: seq(0.99) });

        const plainTarget = createMockParticipant();

        const plain = rollSave({
            ...input,
            target: plainTarget,
            participants: [plainTarget],
            rng: seq(0.99),
        });

        expect(base.bonusDice?.[0].value).toBe(4);
        expect(base.total).toBe(plain.total + 4);
    });
});
