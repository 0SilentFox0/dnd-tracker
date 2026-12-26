import { describe, expect, it } from 'vitest';

import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { dealResistedDamage } from '@/lib/utils/battle/damage/resisted-ability-damage';
import { takeDots } from '@/lib/utils/battle/turn/take-dots';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const warded = (id: string, guardianId: string, tempHp = 0) => {
    const p = makeParticipant({ id, hp: 30, maxHp: 30 });

    return {
        ...p,
        combatStats: { ...p.combatStats, tempHp },
        battleData: {
            ...p.battleData,
            activeEffects: [
                makeEffect('g', {
                    abilityKey: 'guard',
                    source: { participantId: guardianId, name: guardianId },
                    effects: [{ type: 'guard', value: 50 }],
                }),
            ],
        },
    };
};

const hpOf = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id)!.combatStats.currentHp;

const guard = () => makeParticipant({ id: 'g', hp: 30, maxHp: 30 });

const opts = { rules: DEFAULT_RULES, round: 1, map: null, rng: () => 0.5 };

describe('the guardian takes its share of any damage', () => {
    it('damage that was no attack is shared', () => {
        const r = dealResistedDamage(
            [warded('t', 'g'), guard()],
            't',
            10,
            'fire',
            opts
        );

        expect(hpOf(r!.participants, 't')).toBe(25);
        expect(hpOf(r!.participants, 'g')).toBe(25);
    });

    it('temporary HP go first, what is given back returns to HP', () => {
        const r = dealResistedDamage(
            [warded('t', 'g', 4), guard()],
            't',
            10,
            'fire',
            opts
        );

        const target = r!.participants[0].combatStats;

        expect([target.tempHp, target.currentHp]).toEqual([0, 29]);
    });

    it('damage over time is shared', () => {
        const bearer = warded('t', 'g');

        const poisoned = {
            ...bearer,
            battleData: {
                ...bearer.battleData,
                activeEffects: [
                    ...bearer.battleData.activeEffects,
                    makeEffect('p', {
                        dotDamage: { damagePerRound: 10, damageType: 'poison' },
                    }),
                ],
            },
        };

        const r = takeDots(poisoned, [poisoned, guard()], opts);

        expect(r.participant.combatStats.currentHp).toBe(25);
        expect(hpOf(r.participants, 'g')).toBe(25);
    });

    it('two who guard each other share once', () => {
        const r = dealResistedDamage(
            [warded('t', 'g'), warded('g', 't')],
            't',
            10,
            'fire',
            opts
        );

        expect(hpOf(r!.participants, 't')).toBe(25);
        expect(hpOf(r!.participants, 'g')).toBe(25);
    });
});
