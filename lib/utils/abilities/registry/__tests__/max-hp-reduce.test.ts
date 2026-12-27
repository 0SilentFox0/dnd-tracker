import { describe, expect, it } from 'vitest';

import { textOf } from '@/lib/i18n/test/text';
import { resolved, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import type { Effect } from '@/lib/utils/abilities/schema';
import { EffectSchema } from '@/lib/utils/abilities/schema/effects/effects';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { removeEffects } from '@/lib/utils/battle/conditions/query';
import { endTurnCleanup } from '@/lib/utils/battle/turn/end/end-turn-cleanup';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

type MaxHp = Extract<Effect, { kind: 'maxHpBoost' }>;

const target = (hp = 20, maxHp = 20): BattleParticipant => {
    const base = createMockParticipant();

    return {
        ...base,
        basicInfo: { ...base.basicInfo, id: 't', name: 't' },
        combatStats: { ...base.combatStats, currentHp: hp, maxHp },
    };
};

const run = (
    ps: BattleParticipant[],
    effect: Effect,
    damage?: number,
    name = 'Harm'
) =>
    applyEffect({
        participants: ps,
        ability: resolved({
            name,
            trigger: { event: 'spellCast', phase: 'after', role: 'caster' },
            effects: [effect],
        }),
        effectIndex: 0,
        ownerId: 't',
        effect,
        targetIds: ['t'],
        event: {
            type: 'spellCast',
            phase: 'after',
            actorId: 't',
            targetIds: ['t'],
            damage,
        },
        ctx: { round: 1, rng: seq(0.5), rules: DEFAULT_RULES },
    });

const reduce = (extra: Partial<MaxHp> = {}): MaxHp => ({
    kind: 'maxHpBoost',
    reduce: true,
    amount: { percentOf: 'eventDamage', value: 100 },
    ...extra,
});

const only = (r: ReturnType<typeof run>) => r.participants[0];

describe('maxHpBoost reduce', () => {
    it('cuts max HP and clamps current HP', () => {
        const p = only(run([target(20, 20)], reduce(), 8));

        expect(p.combatStats.maxHp).toBe(12);
        expect(p.combatStats.currentHp).toBe(12);
    });

    it('a target at 0 HP stays at 0', () => {
        const p = only(run([target(0, 20)], reduce(), 8));

        expect(p.combatStats.maxHp).toBe(12);
        expect(p.combatStats.currentHp).toBe(0);
    });

    it('a cut larger than max leaves max at 1', () => {
        const p = only(run([target(5, 5)], reduce(), 50));

        expect(p.combatStats.maxHp).toBe(1);
    });

    it('zero damage creates no effect', () => {
        const r = run([target()], reduce(), 0);

        expect(only(r).battleData.activeEffects).toHaveLength(0);
        expect(r.messages).toHaveLength(0);
    });

    it('logs the reduction', () => {
        const r = run([target()], reduce(), 4);

        expect(r.messages.map((m) => textOf(m)).join(' ')).toContain('4');
    });

    it('cleanse gives max HP back without raising current HP', () => {
        const hit = only(run([target(20, 20)], reduce(), 8));

        const cleansed = only(
            run([hit], { kind: 'cleanse' } as Effect, undefined, 'Restoration')
        );

        expect(cleansed.combatStats.maxHp).toBe(20);
        expect(cleansed.combatStats.currentHp).toBe(12);
        expect(cleansed.battleData.activeEffects).toHaveLength(0);
    });

    it('two reductions stack and end one at a time', () => {
        const first = only(run([target()], reduce(), 5));

        const both = only(run([first], reduce(), 3));

        expect(both.combatStats.maxHp).toBe(12);

        const [one] = both.battleData.activeEffects;

        const { participant } = removeEffects(both, (e) => e.id === one.id);

        expect(both.battleData.activeEffects).toHaveLength(2);
        expect(participant.battleData.activeEffects).toHaveLength(1);
        expect(participant.combatStats.maxHp).toBe(12 + (one.maxHpReduced ?? 0));
    });

    it('a timed reduction returns max HP when it ends', () => {
        const hit = only(
            run([target()], reduce({ duration: { rounds: 1 } }), 6)
        );

        const armed = {
            ...hit,
            battleData: {
                ...hit.battleData,
                activeEffects: hit.battleData.activeEffects.map((e) => ({
                    ...e,
                    armed: true as const,
                })),
            },
        };

        const ended = endTurnCleanup(armed, DEFAULT_RULES);

        expect(ended.combatStats.maxHp).toBe(20);
        expect(ended.combatStats.currentHp).toBe(14);
    });

    it('without duration the reduction does not expire on its own', () => {
        const hit = only(run([target()], reduce(), 6));

        const ended = endTurnCleanup(hit, DEFAULT_RULES);

        expect(ended.combatStats.maxHp).toBe(14);
    });

    it('a plain boost behaves as before', () => {
        const p = only(
            run([target(20, 20)], { kind: 'maxHpBoost', amount: 5 })
        );

        expect(p.combatStats.maxHp).toBe(25);
        expect(p.combatStats.currentHp).toBe(25);
        expect(p.battleData.activeEffects).toHaveLength(0);
    });
});

describe('maxHpBoost schema', () => {
    it('duration and fromDamageDealt need reduce', () => {
        expect(
            EffectSchema.safeParse({
                kind: 'maxHpBoost',
                amount: 5,
                duration: { rounds: 3 },
            }).success
        ).toBe(false);
        expect(
            EffectSchema.safeParse({
                kind: 'maxHpBoost',
                amount: 5,
                fromDamageDealt: true,
            }).success
        ).toBe(false);
        expect(
            EffectSchema.safeParse({
                kind: 'maxHpBoost',
                amount: { percentOf: 'eventDamage', value: 100 },
                reduce: true,
                fromDamageDealt: true,
                duration: { rounds: 3 },
            }).success
        ).toBe(true);
    });
});
