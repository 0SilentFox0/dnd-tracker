import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import {
    createMockParticipant,
    grantPassive,
} from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { applyDamageConsequences } from '@/lib/utils/battle/damage/consequences';
import { applyResistance } from '@/lib/utils/battle/resistance';
import { markPerTurnSpent } from '@/lib/utils/battle/resistance/reductions';
import { advanceTurn } from '@/lib/utils/battle/turn';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const reduced = (effect: Partial<StaticEffect> & Record<string, unknown>) =>
    grantPassive(createMockParticipant(), [
        { kind: 'flag', flag: 'damageReduction', amount: 3, ...effect },
    ] as StaticEffect[]);

const hit = (target: BattleParticipant, amount: number, type = 'slashing') => {
    const { finalDamage, perTurnSpent } = applyResistance(
        target,
        amount,
        type,
        { rules: DEFAULT_RULES, rng: () => 0.99 }
    );

    const after = {
        ...target,
        combatStats: {
            ...target.combatStats,
            currentHp: target.combatStats.currentHp - finalDamage,
        },
    };

    const out = applyDamageConsequences({
        before: target,
        after,
        amount: finalDamage,
        damageType: type,
        rules: DEFAULT_RULES,
        rng: () => 0.5,
        participants: [target],
        crit: undefined,
        round: 1,
        map: null,
    });

    return {
        finalDamage,
        perTurnSpent,
        participant: perTurnSpent
            ? markPerTurnSpent(out.participant)
            : out.participant,
    };
};

describe('damageReduction', () => {
    it('subtracts a flat amount from every hit without perTurn', () => {
        const t = reduced({ amount: 3 });

        expect(
            applyResistance(t, 10, 'slashing', { rules: DEFAULT_RULES })
                .finalDamage
        ).toBe(7);
        expect(
            applyResistance(t, 10, 'slashing', { rules: DEFAULT_RULES })
                .finalDamage
        ).toBe(7);
    });

    it('applies only to matching damage types', () => {
        const t = reduced({ amount: 3, damageTypes: ['fire'] });

        expect(
            applyResistance(t, 10, 'slashing', { rules: DEFAULT_RULES })
                .finalDamage
        ).toBe(10);
        expect(
            applyResistance(t, 10, 'fire', { rules: DEFAULT_RULES }).finalDamage
        ).toBe(7);
    });

    it('works after percent resistance and before the damage threshold', () => {
        const t = grantPassive(reduced({ amount: 3 }), [
            {
                kind: 'flag',
                flag: 'resistance',
                damageType: 'all',
                percent: 50,
            },
        ]);

        const r = applyResistance(t, 10, 'slashing', { rules: DEFAULT_RULES });

        expect(r.finalDamage).toBe(2);
        expect(r.steps.at(-1)).toMatchObject({
            kind: 'flat',
            value: -3,
            after: 2,
        });

        const gated = grantPassive(t, [
            { kind: 'flag', flag: 'damageThreshold', value: 3 },
        ]);

        expect(
            applyResistance(gated, 10, 'slashing', { rules: DEFAULT_RULES })
                .finalDamage
        ).toBe(0);
    });

    it('never goes below zero', () => {
        expect(
            applyResistance(reduced({ amount: 50 }), 4, 'slashing', {
                rules: DEFAULT_RULES,
            }).finalDamage
        ).toBe(0);
    });

    it('uses the dice average without rng and a roll with rng', () => {
        const t = reduced({ amount: '1d4' });

        expect(
            applyResistance(t, 10, 'slashing', { rules: DEFAULT_RULES })
                .finalDamage
        ).toBe(8);
        expect(
            applyResistance(t, 10, 'slashing', {
                rules: DEFAULT_RULES,
                rng: () => 0.99,
            }).finalDamage
        ).toBe(6);
    });

    it('leaves a target without the flag untouched', () => {
        const t = createMockParticipant();

        const r = applyResistance(t, 10, 'slashing', { rules: DEFAULT_RULES });

        expect(r.finalDamage).toBe(10);
        expect(r.steps).toEqual([]);
    });

    describe('perTurn', () => {
        it('reduces the first hit only, then again after the turn passes', () => {
            const t = reduced({ amount: '1d4', perTurn: 1 });

            const first = hit(t, 10);

            expect(first.finalDamage).toBe(6);
            expect(first.participant.battleData.damageReductionUsed).toBe(true);
            expect(
                applyResistance(first.participant, 10, 'slashing', {
                    rules: DEFAULT_RULES,
                }).finalDamage
            ).toBe(10);

            const a = makeParticipant({ id: 'a', side: ParticipantSide.ALLY });

            const out = advanceTurn({
                rules: DEFAULT_RULES,
                participants: [a, first.participant],
                pending: [],
                scene: {
                    id: 'b1',
                    campaignId: 'c1',
                    status: 'active',
                    round: 1,
                    turnIndex: 0,
                    version: 1,
                    eventSeq: 0,
                    pendingChoice: null,
                    startedAt: null,
                    completedAt: null,
                },
            });

            const back = out.participants.find(
                (p) => p.basicInfo.id === first.participant.basicInfo.id
            ) as BattleParticipant;

            expect(back.battleData.damageReductionUsed).toBeUndefined();
            expect(
                applyResistance(back, 10, 'slashing', {
                    rules: DEFAULT_RULES,
                    rng: () => 0.99,
                }).finalDamage
            ).toBe(6);
        });

        it('reports the spent reduction for a hit reduced to zero', () => {
            const t = reduced({ amount: '1d4', perTurn: 1 });

            const first = hit(t, 2);

            expect(first.finalDamage).toBe(0);
            expect(first.perTurnSpent).toBe(true);
            expect(first.participant.battleData.damageReductionUsed).toBe(true);
        });

        it('does not spend on non-matching damage types', () => {
            const t = reduced({ amount: 3, perTurn: 1, damageTypes: ['fire'] });

            expect(hit(t, 10, 'slashing').perTurnSpent).toBeUndefined();
            expect(hit(t, 10, 'fire').perTurnSpent).toBe(true);
        });

        it('does not spend when percent immunity already zeroed the hit', () => {
            const t = grantPassive(reduced({ amount: 3, perTurn: 1 }), [
                {
                    kind: 'flag',
                    flag: 'resistance',
                    damageType: 'fire',
                    percent: 100,
                },
            ]);

            const r = hit(t, 10, 'fire');

            expect(r.finalDamage).toBe(0);
            expect(r.perTurnSpent).toBeUndefined();
            expect(
                r.participant.battleData.damageReductionUsed
            ).toBeUndefined();
        });

        it('skips a reduction already spent earlier in the same event', () => {
            const t = reduced({ amount: 3, perTurn: 1 });

            expect(
                applyResistance(t, 10, 'fire', {
                    rules: DEFAULT_RULES,
                    perTurnSpent: true,
                }).finalDamage
            ).toBe(10);
        });
    });
});
