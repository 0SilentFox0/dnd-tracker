import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { D6POOL_SLOT } from '@/lib/__tests__/fixtures/d6pool/definition';
import {
    d6Mitigate,
    d6poolWith,
} from '@/lib/__tests__/fixtures/d6pool/extended';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import type { NonRandomEffect } from '@/lib/utils/abilities/schema';
import { grantPassive } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { applyResistanceForAdditional } from '@/lib/utils/battle/attack/process/hit/damage';
import { applyHitRiders } from '@/lib/utils/battle/attack/process/hit/rider';
import { applyThorns } from '@/lib/utils/battle/attack/process/hit/thorns';
import { handleMiss } from '@/lib/utils/battle/attack/process/miss';
import type { ActionFlow } from '@/lib/utils/battle/common/action-flow';
import { dealResistedDamage } from '@/lib/utils/battle/damage/resisted-ability-damage';
import { mitigateBySystem } from '@/lib/utils/battle/damage/system-mitigate';
import { hazardHit } from '@/lib/utils/battle/grid/obstacles/hazard';
import { resolvePendingHits } from '@/lib/utils/battle/spell/pending-hits';
import { fireTrigger } from '@/lib/utils/battle/spell/zones/fire';
import { applyDOTEffects } from '@/lib/utils/battle/turn/effects';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ResolvedRuleSystem } from '@/lib/utils/rules/systems';
import type { DamageSource } from '@/lib/utils/rules/systems/types/hit';
import type { ZoneTrigger } from '@/lib/utils/spells/model/schema';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const base = vi.hoisted(() => ({
    system: undefined as ResolvedRuleSystem | undefined,
}));

vi.mock('@/lib/utils/rules/systems/lookup', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ruleSystemOf: () => base.system,
}));

const rules = DEFAULT_RULES;

const hook = vi.fn(d6Mitigate);

const without = () => {
    base.system = d6poolWith({});
};

const withHook = () => {
    base.system = d6poolWith({ combat: { mitigate: hook } });
};

beforeEach(() => {
    hook.mockClear();
    without();
});

const victim = (): BattleParticipant =>
    makeParticipant({
        id: 'v',
        side: ParticipantSide.ENEMY,
        hp: 20,
        maxHp: 20,
    });

const weak = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        system: D6POOL_SLOT.write({ pool: 1, weak: true } as { pool: number }),
    },
});

const immune = (p: BattleParticipant) =>
    grantPassive(p, [
        { kind: 'flag', flag: 'resistance', damageType: 'fire', percent: 100 },
    ] as never);

const hpOf = (ps: BattleParticipant[], id = 'v') =>
    ps.find((p) => p.basicInfo.id === id)!.combatStats.currentHp;

const strike: BattleAttack = {
    id: 'a',
    name: 'Strike',
    type: AttackType.MELEE,
    attackBonus: 0,
    damageDice: '1d6',
    damageType: 'fire',
};

const caster = () => makeParticipant({ id: 'c' });

const flowOf = (ps: BattleParticipant[]): ActionFlow => ({
    ps,
    messages: [],
    summons: [],
    ctx: { round: 1, rng: seq(0.5), rules },
});

interface Outcome {
    lost: number;
    log: unknown;
}

const dealDamage = (target: BattleParticipant, killIfHpAtMost?: number) =>
    applyEffect({
        participants: [caster(), target],
        ability: resolved({
            trigger: {
                event: 'spellCast',
                phase: 'after',
                role: 'caster',
            },
            effects: [],
        }),
        effectIndex: 0,
        ownerId: 'c',
        effect: {
            kind: 'dealDamage',
            amount: 5,
            damageType: 'fire',
            ...(killIfHpAtMost && { killIfHpAtMost }),
        } as NonRandomEffect,
        targetIds: ['v'],
        event: {
            type: 'spellCast',
            phase: 'after',
            actorId: 'c',
            targetIds: ['v'],
        },
        ctx: { round: 1, rng: seq(0.5), rules },
    });

/** Every source deals 5 before the hook */
const SOURCES: Record<
    string,
    { source: DamageSource; deal: (target: BattleParticipant) => Outcome }
> = {
    ability: {
        source: 'ability',
        deal: (t) => {
            const r = dealDamage(t);

            return { lost: 20 - hpOf(r.participants), log: r.messages };
        },
    },
    'resisted ability': {
        source: 'ability',
        deal: (t) => {
            const r = dealResistedDamage([caster(), t], 'v', 5, 'fire', {
                rules,
                round: 1,
                map: null,
                rng: seq(0.5),
                actorId: 'c',
            })!;

            return { lost: 20 - hpOf(r.participants), log: r.messages };
        },
    },
    zone: {
        source: 'zone',
        deal: (t) => {
            const r = fireTrigger(
                [caster(), t],
                {
                    casterId: 'c',
                    spellId: 's',
                    spellName: 'Cloud',
                    side: 'all',
                    hitKey: 'k',
                },
                {
                    effects: [
                        {
                            kind: 'dealDamage',
                            amount: 5,
                            damageType: 'fire',
                        },
                    ],
                } as ZoneTrigger,
                'onTurnStart',
                'v',
                { round: 1, rng: seq(0.5), rules }
            );

            return { lost: 20 - hpOf(r.participants), log: r.messages };
        },
    },
    dot: {
        source: 'dot',
        deal: (t) => {
            const r = applyDOTEffects(
                {
                    ...t,
                    battleData: {
                        ...t.battleData,
                        activeEffects: [
                            makeEffect('burn', {
                                dotDamage: {
                                    damagePerRound: 5,
                                    damageType: 'fire',
                                },
                            }),
                        ],
                    },
                },
                { rules, rng: seq(0.5) }
            );

            return { lost: r.damage, log: r.damageMessages };
        },
    },
    hazard: {
        source: 'hazard',
        deal: (t) => {
            const r = hazardHit(
                t,
                { kind: 'hazard', damage: { amount: 5, type: 'fire' } },
                1,
                [t],
                seq(0.5),
                rules,
                null
            )!;

            return {
                lost: 20 - r.participant.combatStats.currentHp,
                log: r.message,
            };
        },
    },
    pending: {
        source: 'pending',
        deal: (t) => {
            const mage = caster();

            mage.battleData.pendingHits = [
                {
                    targetId: 'v',
                    amount: 5,
                    damageType: 'fire',
                    spellName: 's',
                    atRound: 1,
                },
            ] as BattleParticipant['battleData']['pendingHits'];

            const r = resolvePendingHits([mage, t], 'c', {
                rules,
                round: 1,
                rng: seq(0.5),
                map: null,
            });

            return { lost: 20 - hpOf(r.participants), log: r.messages };
        },
    },
    rider: {
        source: 'rider',
        deal: (t) => {
            const flow = flowOf([
                {
                    ...caster(),
                    battleData: {
                        ...caster().battleData,
                        activeEffects: [
                            makeEffect('mark', {
                                hitRider: {
                                    attackKind: 'any',
                                    // rng 0.5 rolls 5 on a d8
                                    extraDice: '1d8',
                                    damageType: 'fire',
                                    chargesLeft: 2,
                                    casterId: 'c',
                                },
                            }),
                        ],
                    },
                },
                t,
            ]);

            applyHitRiders(flow, {
                attackerId: 'c',
                targetId: 'v',
                attack: strike,
                crit: false,
            });

            return { lost: 20 - hpOf(flow.ps), log: flow.messages };
        },
    },
    thorns: {
        source: 'thorns',
        deal: (t) => {
            const ward = makeParticipant({
                id: 'w',
                abilities: [
                    resolved({
                        trigger: { event: 'passive' },
                        effects: [
                            {
                                kind: 'flag',
                                flag: 'thorns',
                                damage: 5,
                                damageType: 'fire',
                                attackKinds: ['melee'],
                            },
                        ],
                    }),
                ],
            });

            const flow = flowOf([ward, t]);

            applyThorns(flow, {
                attackerId: 'v',
                targetId: 'w',
                attack: strike,
                tempHpBefore: 0,
            });

            return { lost: 20 - hpOf(flow.ps), log: flow.messages };
        },
    },
    'extra of a hit': {
        source: 'extra',
        deal: (t) => {
            const r = applyResistanceForAdditional(
                t,
                [{ type: 'fire', value: 5 }],
                1,
                [t],
                'melee',
                rules,
                { rng: seq(0.5) }
            );

            return { lost: r.totalAdditionalDamage, log: [] };
        },
    },
    'guaranteed on a miss': {
        source: 'extra',
        deal: (t) => {
            const flow = flowOf([caster(), t]);

            handleMiss({
                flow,
                attackerId: 'c',
                targetId: 'v',
                attack: { ...strike, guaranteedDamage: 5 },
                d20Roll: 2,
                attackRoll: {
                    isHit: false,
                    isCritical: false,
                    totalAttackValue: 2,
                    attackBonus: 0,
                },
                targetAC: 10,
                currentRound: 1,
                battleId: 'b',
            });

            return { lost: 20 - hpOf(flow.ps), log: flow.messages };
        },
    },
};

describe.each(Object.entries(SOURCES))('%s damage', (_, { source, deal }) => {
    it('is untouched without the hook', () => {
        without();

        expect(deal(victim()).lost).toBe(5);
    });

    it('is softened by the base', () => {
        withHook();

        expect(deal(victim()).lost).toBe(4);
        expect(hook).toHaveBeenCalledTimes(1);
        expect(hook.mock.calls[0][0]).toMatchObject({ source, amount: 5 });
    });

    it('may be raised by the base', () => {
        withHook();

        expect(deal(weak(victim())).lost).toBe(7);
    });

    it('never revives an immunity', () => {
        // abilities' damage meets no resistances unless the base says so
        base.system = d6poolWith({
            combat: { mitigate: hook, resistsAbilityDamage: () => true },
        });

        expect(deal(weak(immune(victim()))).lost).toBe(0);
        expect(hook).not.toHaveBeenCalled();
    });

    it('logs the same when the hook changes nothing', () => {
        without();

        const before = deal(victim()).log;

        base.system = d6poolWith({
            combat: { mitigate: () => undefined },
        });

        expect(deal(victim()).log).toEqual(before);
    });
});

describe('mitigateBySystem', () => {
    const input = (amount: number, target = victim()) => ({
        target,
        amount,
        source: 'ability' as const,
        rules,
        rng: seq(0.5),
    });

    it('takes 1 down to 0 and no further', () => {
        withHook();

        expect(mitigateBySystem(input(1)).amount).toBe(0);

        base.system = d6poolWith({
            combat: { mitigate: () => ({ amount: -3, steps: [] }) },
        });

        expect(mitigateBySystem(input(1)).amount).toBe(0);
    });

    it('turns the steps of the base into damage steps', () => {
        withHook();

        expect(mitigateBySystem(input(5)).steps).toEqual([
            {
                label: 'd6 soak',
                side: 'target',
                kind: 'flat',
                value: -1,
                after: 4,
            },
        ]);
    });
});

describe('a lethal effect', () => {
    it('is not softened', () => {
        withHook();

        expect(hpOf(dealDamage(victim(), 100).participants)).toBe(0);
        expect(hook).not.toHaveBeenCalled();
    });
});

describe('a tick the base raised', () => {
    it('is logged as a plain tick with the total', () => {
        withHook();

        expect(SOURCES.dot.deal(weak(victim())).log).toEqual([
            expect.objectContaining({ message: 'battleLog.turn.dot' }),
        ]);
        expect(SOURCES.dot.deal(victim()).log).toEqual([
            expect.objectContaining({ message: 'battleLog.turn.dotReduced' }),
        ]);
    });
});
