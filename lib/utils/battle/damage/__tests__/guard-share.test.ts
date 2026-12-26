import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { processAttack } from '@/lib/utils/battle/attack/process';
import { applyFlowDamage } from '@/lib/utils/battle/common/action-flow';
import { dealResistedDamage } from '@/lib/utils/battle/damage/resisted-ability-damage';
import { hazardHit } from '@/lib/utils/battle/grid/obstacles/hazard';
import { resolvePendingHits } from '@/lib/utils/battle/spell/pending-hits';
import { takeDots } from '@/lib/utils/battle/turn/start/take-dots';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const heard = resolved(
    {
        id: 'heard',
        trigger: { event: 'damageTaken', role: 'target' },
        effects: [{ kind: 'note', text: 'x' }],
    },
    { id: 's1' }
);

const survive = resolved(
    {
        id: 'survive',
        trigger: { event: 'lethalDamage' },
        limits: { perBattle: 1 },
        effects: [{ kind: 'heal', amount: 1, revive: true }],
    },
    { id: 's2' }
);

const guardian = (hp = 30) =>
    makeParticipant({ id: 'g', hp, maxHp: 30, abilities: [heard, survive] });

const ward = (): BattleParticipant => {
    const p = makeParticipant({
        id: 't',
        side: ParticipantSide.ENEMY,
        hp: 30,
        maxHp: 30,
        abilities: [heard],
    });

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

const lost = (ps: BattleParticipant[], id: string) =>
    30 - find(ps, id).combatStats.currentHp;

const heardBy = (ps: BattleParticipant[], id: string) =>
    find(ps, id).battleData.abilityUsage?.[heard.key]?.battle ?? 0;

const sword: BattleAttack = {
    id: 'sw',
    name: 'sword',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d8',
    damageType: 'slashing',
};

const swing = (g: BattleParticipant) => {
    const a = makeParticipant({ id: 'a' });

    const attacker = {
        ...a,
        battleData: { ...a.battleData, attacks: [sword] },
    };

    const r = processAttack({
        rules: DEFAULT_RULES,
        attacker,
        target: ward(),
        attack: sword,
        d20Roll: 15,
        damageRolls: [8],
        allParticipants: [attacker, ward(), g],
        currentRound: 1,
        battleId: 'b1',
        rng: seq(0),
    });

    return [
        r.targetUpdated,
        ...(r.allParticipantsUpdated ?? []).filter(
            (p) => p.basicInfo.id !== 't'
        ),
    ];
};

describe('the guardian takes its share of attack damage', () => {
    it('once, and each of the two hears its own damage once', () => {
        const ps = swing(guardian());

        expect(lost(ps, 'g')).toBeGreaterThan(0);
        expect(lost(ps, 't') - lost(ps, 'g')).toBeLessThanOrEqual(1);
        expect(heardBy(ps, 't')).toBe(1);
        expect(heardBy(ps, 'g')).toBe(1);
    });

    it('is saved when its share drops it', () => {
        const g = find(swing(guardian(2)), 'g');

        expect(g.combatStats.currentHp).toBe(1);
        expect(g.battleData.abilityUsage?.[survive.key]?.battle).toBe(1);
    });
});

const PATHS: [string, () => BattleParticipant[]][] = [
    [
        'a spell or a fire wave',
        () => {
            const before = ward();

            const flow = {
                ps: [
                    {
                        ...before,
                        combatStats: { ...before.combatStats, currentHp: 20 },
                    },
                    guardian(),
                ],
                messages: [],
                summons: [],
                ctx,
            };

            applyFlowDamage(flow, before, 10);

            return flow.ps;
        },
    ],
    [
        'damage over time',
        () => {
            const w = ward();

            w.battleData.activeEffects.push(
                makeEffect('p', {
                    dotDamage: { damagePerRound: 10, damageType: 'poison' },
                })
            );

            const r = takeDots(w, [w, guardian()], ctx);

            return [
                r.participant,
                ...r.participants.filter((p) => p.basicInfo.id !== 't'),
            ];
        },
    ],
    [
        'a hazard',
        () => {
            const w = ward();

            const r = hazardHit(
                w,
                { kind: 'hazard', damage: { amount: 10, type: 'fire' } },
                1,
                [w, guardian()],
                ctx.rng,
                DEFAULT_RULES,
                null
            )!;

            return [
                r.participant,
                ...r.participants.filter((p) => p.basicInfo.id !== 't'),
            ];
        },
    ],
    [
        'a delayed spell hit',
        () => {
            const caster = makeParticipant({ id: 'c' });

            caster.battleData.pendingHits = [
                {
                    targetId: 't',
                    amount: 10,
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
            dealResistedDamage([ward(), guardian()], 't', 10, 'fire', ctx)!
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
                            amount: 10,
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
];

describe('damage that is no attack is not shared', () => {
    it.each(PATHS)('%s', (_name, run) => {
        const ps = run();

        expect(lost(ps, 't')).toBe(10);
        expect(lost(ps, 'g')).toBe(0);
    });
});
