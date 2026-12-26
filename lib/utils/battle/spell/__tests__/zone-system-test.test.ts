import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { fireTrigger } from '@/lib/utils/battle/spell/zones/fire';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ResistTestCtx } from '@/lib/utils/rules/systems/types';
import type { ZoneTrigger } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

const resist = vi.hoisted(() => vi.fn());

const testedOn = vi.hoisted(() => ({ on: false }));

vi.mock('@/lib/utils/rules/systems', async (orig) => {
    const actual = await orig<typeof import('@/lib/utils/rules/systems')>();

    return {
        ...actual,
        ruleSystemOf: (rules: Parameters<typeof actual.ruleSystemOf>[0]) => {
            const s = actual.ruleSystemOf(rules);

            return testedOn.on
                ? { ...s, magic: { ...s.magic, tested: { resistTest: resist } } }
                : s;
        },
    };
});

const trigger: ZoneTrigger = {
    systemTest: { test: 'perception' },
    effects: [
        { kind: 'dealDamage', amount: 7, damageType: 'fire', target: 'eventTarget' },
    ],
};

const src = {
    casterId: 'c',
    spellId: 's',
    spellName: 'Mist',
    side: 'all' as const,
    hitKey: 'z',
};

const hpAfter = (out: BattleParticipant[]) =>
    out.find((p) => p.basicInfo.id === 'foe')?.combatStats.currentHp;

const fire = (passed: boolean) => {
    testedOn.on = true;
    resist.mockReset();
    resist.mockImplementation((ctx: ResistTestCtx) => ({
        passed,
        lines: [{ key: 'x', params: { t: ctx.test } }],
    }));

    const ps = [
        makeParticipant({ id: 'c' }),
        makeParticipant({ id: 'foe', side: ParticipantSide.ENEMY, hp: 30, maxHp: 30 }),
    ];

    return fireTrigger(ps, src, trigger, 'onTurnStart', 'foe', {
        round: 1,
        rng: () => 0.5,
        rules: DEFAULT_RULES,
    });
};

describe('zone trigger systemTest', () => {
    it('a failed test fires the effects', () => {
        const out = fire(false);

        expect(out.failed).toBe(true);
        expect(hpAfter(out.participants)).toBe(23);
        expect(resist).toHaveBeenCalledWith(
            expect.objectContaining({ test: 'perception' })
        );
    });

    it('a passed test fires nothing', () => {
        const out = fire(true);

        expect(out.failed).toBe(false);
        expect(hpAfter(out.participants)).toBe(30);
    });

    it('a system without resistTest logs a line and does not fire', () => {
        testedOn.on = false;

        const ps = [
            makeParticipant({ id: 'c' }),
            makeParticipant({ id: 'foe', side: ParticipantSide.ENEMY, hp: 30, maxHp: 30 }),
        ];

        const out = fireTrigger(ps, src, trigger, 'onTurnStart', 'foe', {
            round: 1,
            rng: () => 0.5,
            rules: DEFAULT_RULES,
        });

        expect(out.failed).toBe(false);
        expect(hpAfter(out.participants)).toBe(30);
        expect(out.messages).toHaveLength(1);
    });
});
