import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run-abilities';
import {
    applyFlowDamage,
    settleDowned,
} from '@/lib/utils/battle/common/action-flow';
import { dealResistedDamage } from '@/lib/utils/battle/damage/resisted-ability-damage';
import { hazardHit } from '@/lib/utils/battle/grid/hazard';
import { resolvePendingHits } from '@/lib/utils/battle/spell/pending-hits';
import { takeDots } from '@/lib/utils/battle/turn/take-dots';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { loseWounds } from '@/systems/wfrp/rules/combat/direct-damage';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleParticipant } from '@/types/battle';

const survive = resolved({
    id: 'survive',
    trigger: { event: 'lethalDamage' },
    limits: { perBattle: 1 },
    effects: [{ kind: 'heal', amount: 1, revive: true }],
});

const onKill = resolved(
    {
        id: 'kill',
        trigger: { event: 'kill', role: 'killer' },
        effects: [{ kind: 'note', text: 'x' }],
    },
    { id: 's2' }
);

const guardian = (abilities = [survive]) =>
    makeParticipant({ id: 'g', hp: 3, maxHp: 30, abilities });

const ward = (): BattleParticipant => {
    const p = makeParticipant({ id: 't', hp: 30, maxHp: 30 });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: [
                makeEffect('ge', {
                    abilityKey: 'guard',
                    source: { participantId: 'g', name: 'g' },
                    effects: [{ type: 'guard', value: 50 }],
                }),
            ],
        },
    };
};

const ctx = { rules: DEFAULT_RULES, round: 1, map: null, rng: () => 0.5 };

const find = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id)!;

const PATHS: [string, () => BattleParticipant[]][] = [
    [
        'an attack-less flow blow (spell, fire wave)',
        () => {
            const before = ward();

            const flow = {
                ps: [
                    {
                        ...before,
                        combatStats: { ...before.combatStats, currentHp: 10 },
                    },
                    guardian(),
                ],
                messages: [],
                summons: [],
                ctx,
            };

            applyFlowDamage(flow, before, 20);

            return flow.ps;
        },
    ],
    [
        'damage over time',
        () => {
            const w = ward();

            w.battleData.activeEffects.push(
                makeEffect('p', {
                    dotDamage: { damagePerRound: 20, damageType: 'poison' },
                })
            );

            return takeDots(w, [w, guardian()], ctx).participants;
        },
    ],
    [
        'a hazard',
        () => {
            const w = ward();

            return hazardHit(
                w,
                { kind: 'hazard', damage: { amount: 20, type: 'fire' } },
                1,
                [w, guardian()],
                ctx.rng,
                DEFAULT_RULES,
                null
            )!.participants;
        },
    ],
    [
        'a delayed spell hit',
        () => {
            const caster = makeParticipant({ id: 'c' });

            caster.battleData.pendingHits = [
                {
                    targetId: 't',
                    amount: 20,
                    damageType: 'fire',
                    spellName: 's',
                    atRound: 1,
                },
            ] as BattleParticipant['battleData']['pendingHits'];

            return resolvePendingHits([caster, ward(), guardian()], 'c', ctx)
                .participants;
        },
    ],
    [
        'a maneuver',
        () =>
            dealResistedDamage([ward(), guardian()], 't', 20, 'fire', ctx)!
                .participants,
    ],
    [
        'ability damage',
        () => {
            const hurting = resolved(
                {
                    trigger: { event: 'action' },
                    effects: [
                        {
                            kind: 'dealDamage',
                            amount: 20,
                            target: 'eventTarget',
                        } as never,
                    ],
                },
                { id: 's3' }
            );

            return runAbilities(
                [
                    makeParticipant({ id: 'c', abilities: [hurting] }),
                    ward(),
                    guardian(),
                ],
                {
                    type: 'action',
                    actorId: 'c',
                    abilityKey: hurting.key,
                    targetIds: ['t'],
                } as never,
                ctx
            ).participants;
        },
    ],
    [
        'WFRP wounds',
        () => {
            const w = ward();

            return loseWounds([w, guardian()], w, 20, {
                rules: WFRP_RULES,
                rng: ctx.rng,
                round: 1,
            }).participants;
        },
    ],
];

describe('a guardian dropped by its share is settled', () => {
    it.each(PATHS)('its "stay at 1 HP" fires: %s', (_name, run) => {
        const g = find(run(), 'g');

        expect(g.combatStats.currentHp).toBe(1);
        expect(g.battleData.abilityUsage?.[survive.key]?.battle).toBe(1);
    });

    it('is killed once, and the killer credited once', () => {
        const before = ward();

        const flow = {
            ps: [
                {
                    ...before,
                    combatStats: { ...before.combatStats, currentHp: 10 },
                },
                {
                    ...guardian([]),
                    basicInfo: {
                        ...guardian([]).basicInfo,
                        side: ParticipantSide.ENEMY,
                    },
                },
                makeParticipant({ id: 'c', abilities: [onKill] }),
            ],
            messages: [],
            summons: [],
            ctx,
        };

        applyFlowDamage(flow, before, 20, undefined, undefined, 'fire', 'c');
        settleDowned(flow, 'g', 'c');

        expect(
            find(flow.ps, 'c').battleData.abilityUsage?.[onKill.key]?.battle
        ).toBe(1);
    });
});
