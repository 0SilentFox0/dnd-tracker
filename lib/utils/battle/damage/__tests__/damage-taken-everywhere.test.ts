import { describe, expect, it, vi } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { applyFireWave } from '@/lib/utils/battle/attack/process/hit/fire-wave';
import { judge } from '@/lib/utils/battle/attack/process/judge';
import { hazardHit } from '@/lib/utils/battle/grid/obstacles/hazard';
import { maneuverResult, strikeAll } from '@/lib/utils/battle/maneuvers/strike';
import { resolvePendingHits } from '@/lib/utils/battle/spell/pending-hits';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

const witness = () =>
    resolved({
        trigger: { event: 'damageTaken', role: 'target' },
        effects: [
            {
                kind: 'modifyStat',
                stat: 'armor',
                flat: 1,
                target: 'self',
                duration: { rounds: 3 },
            },
        ],
    });

const ability = witness();

const hurtCount = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id)!.battleData.abilityUsage?.[
        ability.key
    ]?.battle ?? 0;

const victim = (
    id = 't',
    over: Partial<BattleParticipant['battleData']> = {}
) => {
    const p = makeParticipant({ id, hp: 30, maxHp: 30, abilities: [ability] });

    return { ...p, battleData: { ...p.battleData, ...over } };
};

const ctx = { rules: DEFAULT_RULES, round: 1, map: null, rng: () => 0.5 };

describe('damageTaken fires for every damage', () => {
    it('for a fire wave', () => {
        const wave = resolved({
            trigger: { event: 'passive' },
            effects: [
                { kind: 'flag', flag: 'fireWave', size: 6, percent: 100 },
            ],
        });

        const attacker = makeParticipant({ id: 'a', abilities: [wave] });

        const near = (p: BattleParticipant, x: number) => ({
            ...p,
            battleData: { ...p.battleData, position: { x, y: 0 } },
        });

        const enemy = (id: string, x: number) =>
            near(
                {
                    ...victim(id),
                    basicInfo: {
                        ...victim(id).basicInfo,
                        side: ParticipantSide.ENEMY,
                    },
                },
                x
            );

        const flow = {
            ps: [near(attacker, 0), enemy('first', 1), enemy('t', 2)],
            messages: [],
            summons: [],
            ctx: {
                ...ctx,
                map: { cols: 10, rows: 10, background: null, opacity: 0.3 },
            },
        };

        applyFireWave(flow, 'a', 'first', 5);

        expect(hurtCount(flow.ps, 't')).toBe(1);
    });

    it('is reported by damage that was no attack (maneuver strike)', () => {
        const r = strikeAll(
            maneuverResult([victim()]),
            [{ targetId: 't', amount: 10 }],
            { ...ctx, actorId: 'a', damageType: 'fire', name: 'n' }
        );

        expect(r.events).toMatchObject([
            { actorId: 'a', targetId: 't', amount: 10 },
        ]);
    });

    it('is reported by a hazard, with its caster', () => {
        const target = victim();

        const hit = hazardHit(
            target,
            {
                kind: 'hazard',
                damage: { amount: 5, type: 'fire', casterId: 'c' },
            },
            1,
            [target],
            ctx.rng,
            DEFAULT_RULES,
            null
        );

        expect(hit?.events).toMatchObject([
            { actorId: 'c', targetId: 't', amount: 5 },
        ]);
    });

    it('is reported by a delayed spell hit', () => {
        const caster = makeParticipant({ id: 'c' });

        caster.battleData.pendingHits = [
            {
                targetId: 't',
                amount: 7,
                damageType: 'fire',
                spellName: 's',
                atRound: 1,
            },
        ] as BattleParticipant['battleData']['pendingHits'];

        const r = resolvePendingHits(
            [
                caster,
                {
                    ...victim(),
                    basicInfo: {
                        ...victim().basicInfo,
                        side: ParticipantSide.ENEMY,
                    },
                },
            ],
            'c',
            ctx
        );

        expect(r.events).toMatchObject([
            { actorId: 'c', targetId: 't', amount: 7 },
        ]);
    });

    it('for a wound a rule system applies in its attack update (riposte, fumble)', () => {
        const spy = vi
            .spyOn(ruleSystemOf(DEFAULT_RULES).combat, 'resolveAttack')
            .mockReturnValue({
                isHit: false,
                lines: [],
                attackRoll: { isHit: false },
                attackerUpdate: (p: BattleParticipant) => ({
                    ...p,
                    combatStats: { ...p.combatStats, currentHp: 25 },
                }),
            } as never);

        const flow = {
            ps: [victim(), victim('g')],
            messages: [],
            summons: [],
            ctx,
        };

        judge(
            { flow, attackerId: 't', targetId: 'g', params: {} } as never,
            {}
        );

        expect(hurtCount(flow.ps, 't')).toBe(1);
        spy.mockRestore();
    });
});
