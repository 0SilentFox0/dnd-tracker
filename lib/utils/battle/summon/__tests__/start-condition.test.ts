import { describe, expect, it } from 'vitest';

import { CombatStatus } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { NonRandomEffectSchema as SummonSchema } from '@/lib/utils/abilities/schema/effects/effects';
import { hasCondition } from '@/lib/utils/battle/kit';
import { applyAbilitySummons } from '@/lib/utils/battle/summon/ability-summons';
import { dismissExpiredSummons } from '@/lib/utils/battle/summon/dismiss';
import { inlineUnitRow } from '@/lib/utils/battle/summon/inline-summon';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const row = inlineUnitRow(
    { name: 'Wolf', size: 'medium', ac: 12, hp: 11 },
    'wolf',
    'c'
);

const run = (extra: Record<string, unknown>, order: BattleParticipant[]) =>
    applyAbilitySummons(
        [{ ownerId: 'druid', unitId: 'wolf', count: 1, ...extra }],
        order,
        {
            campaignId: 'c',
            battleId: 'b',
            rng: () => 0.5,
            rules: DEFAULT_RULES,
            deps: { loadPool: async () => ({ units: [row], races: [] }) },
            round: 1,
        }
    );

const wolves = (order: BattleParticipant[]) =>
    order.filter((p) => p.battleData.summonedBy === 'druid');

describe('summon startCondition', () => {
    it('the summoned arrives prone', async () => {
        const { order } = await run(
            { startCondition: { key: 'prone', sourceName: 'Call' } },
            [makeParticipant({ id: 'druid' })]
        );

        expect(hasCondition(wolves(order)[0], 'prone')).toBe(true);
    });

    it('an unknown key is ignored', async () => {
        const { order } = await run(
            { startCondition: { key: 'nope', sourceName: 'Call' } },
            [makeParticipant({ id: 'druid' })]
        );

        expect(wolves(order)).toHaveLength(1);
        expect(wolves(order)[0].battleData.activeEffects).toEqual([]);
    });
});

describe('summon endsWithCaster', () => {
    const down = (order: BattleParticipant[]) =>
        order.map((p) =>
            p.basicInfo.id === 'druid'
                ? {
                      ...p,
                      combatStats: {
                          ...p.combatStats,
                          currentHp: 0,
                          status: CombatStatus.UNCONSCIOUS,
                      },
                  }
                : p
        );

    const woundedOnly = (order: BattleParticipant[]) =>
        order.map((p) =>
            p.basicInfo.id === 'druid'
                ? { ...p, combatStats: { ...p.combatStats, currentHp: 0 } }
                : p
        );

    it('vanishes when the caster is out of the fight, stays without the flag', async () => {
        const bound = await run({ endsWithCaster: true }, [
            makeParticipant({ id: 'druid' }),
        ]);

        expect(wolves(bound.order)[0].battleData.summonLife).toEqual({
            spellId: '',
            casterId: 'druid',
        });

        const gone = dismissExpiredSummons(down(bound.order), 3, DEFAULT_RULES);

        expect(wolves(gone.participants)[0].combatStats.status).toBe(
            CombatStatus.DEAD
        );

        expect(
            wolves(
                dismissExpiredSummons(
                    woundedOnly(bound.order),
                    3,
                    DEFAULT_RULES
                ).participants
            )[0].combatStats.status
        ).toBe(CombatStatus.ACTIVE);

        const free = await run({}, [makeParticipant({ id: 'druid' })]);

        expect(wolves(free.order)[0].battleData.summonLife).toBeUndefined();
        expect(
            wolves(
                dismissExpiredSummons(down(free.order), 3, DEFAULT_RULES)
                    .participants
            )[0].combatStats.status
        ).toBe(CombatStatus.ACTIVE);
    });
});

describe('summon schema', () => {
    it('accepts the new fields and rejects an empty condition', () => {
        const base = { kind: 'summon', unitId: 'u' };

        expect(
            SummonSchema.safeParse({
                ...base,
                startCondition: 'prone',
                endsWithCaster: true,
            }).success
        ).toBe(true);
        expect(
            SummonSchema.safeParse({ ...base, startCondition: '' }).success
        ).toBe(false);
    });
});
