import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';

const seen = vi.hoisted(() => ({
    amounts: [] as number[],
    strip: false,
}));

vi.mock('@/lib/utils/battle/damage/consequences', async (importOriginal) => {
    const actual =
        await importOriginal<
            typeof import('@/lib/utils/battle/damage/consequences')
        >();

    return {
        ...actual,
        applyDamageConsequences: (
            args: Parameters<typeof actual.applyDamageConsequences>[0]
        ) => {
            seen.amounts.push(args.amount);

            return actual.applyDamageConsequences(args);
        },
    };
});

vi.mock('@/lib/utils/rules/systems', async (importOriginal) => {
    const actual =
        await importOriginal<typeof import('@/lib/utils/rules/systems')>();

    return {
        ...actual,
        // a base without temporary hit points that says nothing about ticks
        ruleSystemOf: (rules: Parameters<typeof actual.ruleSystemOf>[0]) => {
            const system = actual.ruleSystemOf(rules);

            return seen.strip
                ? { ...system, resources: { tempHp: false as const } }
                : system;
        },
    };
});

import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { takeDots } from '@/lib/utils/battle/turn/start/take-dots';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const tick = (key: string) => {
    const p = makeParticipant({ id: 'hero' });

    const hero = {
        ...p,
        combatStats: { ...p.combatStats, maxHp: 30, currentHp: 4, tempHp: 0 },
        battleData: {
            ...p.battleData,
            activeEffects: [
                makeEffect('burn', {
                    type: 'debuff',
                    duration: 5,
                    dotDamage: { damagePerRound: 10, damageType: 'fire' },
                }),
            ],
        },
    };

    takeDots(hero, [hero], {
        rng: () => 0.5,
        rules: { ...DEFAULT_RULES, system: { key } },
        round: 1,
        map: null,
    });

    return seen.amounts;
};

describe('the overkill of a tick', () => {
    beforeEach(() => {
        seen.amounts.length = 0;
        seen.strip = false;
    });

    it('counts in d20', () => {
        expect(tick('d20')).toEqual([10]);
    });

    it('does not count in WFRP', () => {
        expect(tick('wfrp')).toEqual([4]);
    });

    it('is not decided by the lack of temporary hit points', () => {
        seen.strip = true;

        expect(tick('d20')).toEqual([10]);
    });
});
