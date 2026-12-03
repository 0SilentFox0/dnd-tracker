import { describe, expect, it } from 'vitest';

import {
    heroes,
    rules,
    unitOf,
} from '../../../../scripts/templates/systems/wfrp/__tests__/grim-e2e-helpers';

import { CombatStatus } from '@/lib/constants/battle';
import { applyAbilitySummons } from '@/lib/utils/battle/summon/ability-summons';
import { dismissExpiredSummons } from '@/lib/utils/battle/summon/dismiss';
import { applyTransforms } from '@/lib/utils/battle/transform/apply-transforms';
import type { UnitFromPrisma } from '@/lib/utils/battle/types/participant';
import { wfrpConditionEffectKey } from '@/systems/wfrp/rules/conditions/catalog';
import type { BattleParticipant } from '@/types/battle';

const skeleton = unitOf('Mire Skeleton');

const wolf = unitOf('Gaunt Wolf');

const deps = {
    loadPool: async () => ({ units: [skeleton, wolf] as never[], races: [] }),
};

const opts = {
    campaignId: 'c1',
    battleId: 'b1',
    rng: () => 0.5,
    rules,
    deps,
    round: 1,
};

const summon = (
    order: BattleParticipant[],
    extra: Record<string, unknown> = {}
) =>
    applyAbilitySummons(
        [
            {
                ownerId: order[0].basicInfo.id,
                unitId: skeleton.id,
                count: 1,
                ...extra,
            },
        ],
        order,
        opts
    );

const summoned = (order: BattleParticipant[]) =>
    order.filter((p) => p.basicInfo.sourceId === skeleton.id);

describe('summon on a wfrp base', () => {
    it('summons a Grim unit by unitId', async () => {
        const { order } = await summon(heroes());

        expect(summoned(order)).toHaveLength(1);
    });

    it('startCondition prone applies the wfrp condition', async () => {
        const { order } = await summon(heroes(), {
            startCondition: { key: 'prone', sourceName: 'Call' },
        });

        const [s] = summoned(order);

        expect(
            s.battleData.activeEffects.some(
                (e) => e.abilityKey === wfrpConditionEffectKey('prone')
            )
        ).toBe(true);
    });

    it('an unknown start condition is skipped without throwing', async () => {
        const { order } = await summon(heroes(), {
            startCondition: { key: 'nope', sourceName: 'Call' },
        });

        expect(summoned(order)[0].battleData.activeEffects).toEqual([]);
    });

    it('endsWithCaster dismisses the summon once the caster is down', async () => {
        const { order } = await summon(heroes(), { endsWithCaster: true });

        expect(dismissExpiredSummons(order, 5, rules).participants).toBe(order);

        const down = order.map((p) =>
            p.basicInfo.id === order[0].basicInfo.id
                ? {
                      ...p,
                      combatStats: {
                          ...p.combatStats,
                          status: CombatStatus.UNCONSCIOUS,
                      },
                  }
                : p
        );

        const out = dismissExpiredSummons(down, 5, rules).participants;

        expect(summoned(out)[0].battleData.dismissed).toBe(true);
        expect(summoned(out)[0].combatStats.status).toBe(CombatStatus.DEAD);
    });
});

describe('transform on a wfrp participant', () => {
    it('swaps wounds, speed and attacks but keeps the hero characteristics', async () => {
        const [hero] = heroes();

        const out = await applyTransforms(
            [hero],
            [
                {
                    targetId: hero.basicInfo.id,
                    casterId: hero.basicInfo.id,
                    unitId: wolf.id,
                    effect: {
                        kind: 'transform',
                        options: [wolf.id, skeleton.id],
                        revertAtZero: true,
                        duration: { rounds: 5 },
                    },
                    spellId: 's',
                    spellName: 'Shape',
                    castId: 'c',
                    expiresRound: 7,
                },
            ],
            {
                ...opts,
                deps: {
                    loadPool: async () => ({
                        units: [wolf as UnitFromPrisma],
                        races: [],
                    }),
                },
            }
        );

        const [p] = out.order;

        expect(p.combatStats).toMatchObject({ maxHp: 10, speed: 54 });
        expect(p.battleData.attacks.map((a) => a.name)).toEqual([
            'Claws +5',
            'Bite +5',
        ]);
        expect(p.abilities.system).toEqual(hero.abilities.system);
    });
});
