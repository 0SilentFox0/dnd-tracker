import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { makeEffect } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    createMockParticipant,
    grantPassive,
} from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { takeDots } from '@/lib/utils/battle/turn/start/take-dots';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

const FIVE_E = parseRules(initialRules({ key: 'dnd5e' }));

const resist = (percent: number) => ({
    kind: 'flag' as const,
    flag: 'resistance' as const,
    damageType: 'fire',
    percent,
});

const reduction = {
    kind: 'flag' as const,
    flag: 'damageReduction' as const,
    amount: 3,
    perTurn: 1 as const,
};

const burn = (id: string) =>
    makeEffect(id, {
        type: 'debuff',
        dotDamage: { damagePerRound: 10, damageType: 'fire' },
    });

function burning(
    flags: Parameters<typeof grantPassive>[1],
    dots = ['burn'],
    used = false
): BattleParticipant {
    const p = grantPassive(createMockParticipant(), flags);

    return {
        ...p,
        combatStats: { ...p.combatStats, currentHp: 40, maxHp: 40, tempHp: 0 },
        battleData: {
            ...p.battleData,
            activeEffects: dots.map(burn),
            ...(used && { damageReductionUsed: true }),
        },
    };
}

const tick = (p: BattleParticipant, rules = FIVE_E) =>
    takeDots(p, [p], { rng: () => 0, rules, round: 1, map: null }).participant;

const lost = (p: BattleParticipant, rules = FIVE_E) =>
    40 - tick(p, rules).combatStats.currentHp;

describe('resistances on a damage over time tick', () => {
    it.each([
        ['two sources do not stack in 5e', [resist(50), resist(50)], 5],
        ['one source halves', [resist(50)], 5],
        ['resistance and vulnerability cancel', [resist(50), resist(-100)], 10],
    ])('%s', (_, flags, damage) => {
        expect(lost(burning(flags))).toBe(damage);
    });

    it('homm keeps summing the sources', () => {
        const p = burning([resist(50), resist(50)]);

        expect(lost(p, DEFAULT_RULES)).toBe(0);
    });

    it('a once-per-turn reduction cuts one dot and is marked', () => {
        const p = burning([reduction], ['a', 'b']);

        expect(lost(p)).toBe(17);
        expect(tick(p).battleData.damageReductionUsed).toBe(true);
    });

    it('a reduction already spent this turn does not cut the tick', () => {
        expect(lost(burning([reduction], ['a'], true))).toBe(10);
    });

    it('is marked even when it swallows the whole tick', () => {
        const p = burning([{ ...reduction, amount: 20 }]);

        expect(tick(p).battleData.damageReductionUsed).toBe(true);
    });
});
