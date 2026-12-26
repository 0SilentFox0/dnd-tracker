import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { bakePassives } from '@/lib/utils/abilities/build/bake';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { scaleValue } from '@/lib/utils/abilities/engine/core/scales/value';
import type { AnyEffect, FlagEffect } from '@/lib/utils/abilities/schema';
import {
    fireSettledChecks,
    pushSettled,
} from '@/lib/utils/battle/checks/settled';
import { advanceTurn } from '@/lib/utils/battle/turn/advance-turn';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { SCALE_COLORS, ScaleSchema } from '@/lib/utils/rules/scales/schema';
import type { BattleParticipant } from '@/types/battle';

const rules = {
    ...DEFAULT_RULES,
    scales: {
        list: [
            ScaleSchema.parse({
                id: 'courage',
                name: 'Courage',
                enabled: true,
                color: SCALE_COLORS[0],
                appliesTo: 'all',
                min: -3,
                max: 3,
                start: 0,
                visibleTo: 'allies',
                keep: 'battle',
                recovery: [],
                fear: true,
                thresholds: [],
                ready: 'courage',
            }),
        ],
    },
};

const ctx = { round: 1, rng: seq(0.99), rules, map: null };

const scaled = (p: BattleParticipant, value = 0): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        scales: { courage: { value, min: -3, max: 3 } },
    },
});

const byButton = (effects: AnyEffect[]) =>
    resolved({ trigger: { event: 'bonusAction' }, effects });

const run = (effects: AnyEffect[], p: BattleParticipant) => {
    const ability = byButton(effects);

    const owner = {
        ...p,
        battleData: { ...p.battleData, resolvedAbilities: [ability] },
    };

    return runAbilities(
        [owner],
        {
            type: 'bonusAction',
            actorId: 'p',
            abilityKey: ability.key,
            targetIds: [],
        },
        ctx
    );
};

const change = (
    op: 'add' | 'subtract' | 'set',
    amount: number | string
): AnyEffect => ({
    kind: 'changeScale',
    scale: 'courage',
    op,
    amount,
    target: 'self',
});

const valueOf = (p: BattleParticipant) => p.battleData.scales?.courage.value;

const immune: FlagEffect = {
    kind: 'flag',
    flag: 'conditionImmunity',
    conditions: ['fear'],
};

const withImmunity = (p: BattleParticipant) => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: [
            {
                id: 'i',
                name: 'i',
                type: 'buff' as const,
                duration: 2,
                appliedAt: { round: 1, timestamp: new Date(0) },
                effects: [],
                abilityEffects: [immune],
            },
        ],
    },
});

const me = (value = 0) => scaled(makeParticipant({ id: 'p' }), value);

describe('changeScale', () => {
    it('adds, subtracts and sets within the bounds, dice included', () => {
        const after = (effect: AnyEffect, from = 0) =>
            valueOf(run([effect], me(from)).participants[0]);

        expect(after(change('add', 2), 2)).toBe(3);
        expect(after(change('subtract', 2))).toBe(-2);
        expect(after(change('set', 1), -3)).toBe(1);
        expect(after(change('add', -1))).toBe(-1);
        expect(after(change('add', '1d2'))).toBe(2);
    });

    it('says nothing without the scale', () => {
        const r = run([change('add', 1)], makeParticipant({ id: 'p' }));

        expect(r.messages).toEqual([]);
    });

    it('fear immunity stops only the losses', () => {
        const after = (effect: AnyEffect) =>
            valueOf(run([effect], withImmunity(me())).participants[0]);

        expect(after(change('subtract', 1))).toBe(0);
        expect(after(change('set', -2))).toBe(0);
        expect(after(change('add', 1))).toBe(1);
    });

    it('fear immunity stops a timed loss too', () => {
        const timed: AnyEffect = {
            kind: 'modifyStat',
            stat: 'scale',
            scale: 'courage',
            flat: -2,
            target: 'self',
            duration: { rounds: 2 },
        };

        const r = run([timed], withImmunity(me()));

        expect(scaleValue(r.participants[0], 'courage').value).toBe(0);
    });

    it('is baked from a passive, clamped', () => {
        const passive = resolved({
            trigger: { event: 'passive' },
            effects: [
                {
                    kind: 'modifyStat',
                    stat: 'scale',
                    scale: 'courage',
                    flat: 2,
                },
            ],
        });

        const p = me(2);

        const q = bakePassives({
            ...p,
            battleData: { ...p.battleData, resolvedAbilities: [passive] },
        });

        expect(valueOf(q)).toBe(3);
    });
});

const check = (failure: AnyEffect[]) =>
    ({
        kind: 'check',
        scale: 'courage',
        dice: '1d10',
        atLeast: 11,
        success: [],
        ...(failure.length && { failure }),
    }) as AnyEffect;

const rolled = (failure: AnyEffect[]) => {
    const ability = resolved({
        trigger: { event: 'bonusAction' },
        rolls: 'auto',
        effects: [check(failure)],
    });

    const p = me();

    return runAbilities(
        [{ ...p, battleData: { ...p.battleData, resolvedAbilities: [ability] } }],
        {
            type: 'bonusAction',
            actorId: 'p',
            abilityKey: ability.key,
            targetIds: [],
        },
        { ...ctx, rng: () => 0 }
    ).participants[0];
};

describe('settled checks', () => {
    it('keeps the result; a failure needs a branch', () => {
        expect(rolled([]).battleData.settledChecks).toEqual([
            { scale: 'courage', result: 'success' },
        ]);
        expect(rolled([change('add', 1)]).battleData.settledChecks).toEqual([
            { scale: 'courage', result: 'fail' },
        ]);
    });

    it('hands back the same list when nothing waits', () => {
        const ps = [me()];

        expect(fireSettledChecks(ps, ctx).participants).toBe(ps);
    });

    const reward = resolved({
        id: 'reward',
        trigger: {
            event: 'checkResolved',
            scale: 'courage',
            result: 'success',
            whose: 'self',
        },
        effects: [change('add', 1)],
    });

    const waiting = () => {
        const p = me();

        return pushSettled(
            {
                ...p,
                battleData: { ...p.battleData, resolvedAbilities: [reward] },
            },
            { scale: 'courage', result: 'success' }
        );
    };

    it('fires once at the end of the turn', () => {
        const enemy = makeParticipant({ id: 'e', side: ParticipantSide.ENEMY });

        const scene = {
            id: 'b',
            turnIndex: 0,
            round: 1,
            status: 'active' as const,
            eventSeq: 0,
        };

        const first = advanceTurn({
            participants: [waiting(), enemy],
            pending: [],
            scene: scene as never,
            rules,
            rng: () => 0.5,
        });

        expect(valueOf(first.participants[0])).toBe(1);
        expect(first.participants[0].battleData.settledChecks).toBeUndefined();

        const second = advanceTurn({
            participants: first.participants,
            pending: [],
            scene: { ...scene, ...first.scene } as never,
            rules,
            rng: () => 0.5,
        });

        expect(valueOf(second.participants[0])).toBe(1);
    });
});

describe('spendReaction', () => {
    it('keeps the reaction spent until the own turn comes again', () => {
        const panic = resolved({
            trigger: { event: 'turnStart' },
            effects: [
                {
                    kind: 'forcedAction',
                    action: 'halt',
                    spendReaction: true,
                } as AnyEffect,
            ],
        });

        const p = makeParticipant({ id: 'p', abilities: [panic] });

        const halted = runAbilities(
            [p, makeParticipant({ id: 'q' }), makeParticipant({ id: 'r' })],
            { type: 'turnStart', actorId: 'p' },
            ctx
        ).participants;

        expect(halted[0].actionFlags.hasUsedReaction).toBe(true);

        const next = advanceTurn({
            participants: halted,
            pending: [],
            scene: {
                id: 'b',
                turnIndex: 0,
                round: 1,
                status: 'active',
                eventSeq: 0,
            } as never,
            rules,
            rng: () => 0.5,
        });

        expect(next.participants[0].actionFlags.hasUsedReaction).toBe(true);
    });
});

describe('log lines with a scale number', () => {
    const veils = (
        effect: AnyEffect,
        visibleTo?: 'all' | 'allies' | 'dm'
    ): unknown[] => {
        const ability = byButton([effect]);

        const p = me();

        const list = visibleTo
            ? [{ ...rules.scales.list[0], visibleTo }]
            : [];

        const r = runAbilities(
            [
                {
                    ...p,
                    battleData: {
                        ...p.battleData,
                        resolvedAbilities: [{ ...ability, rolls: 'auto' }],
                    },
                },
            ],
            {
                type: 'bonusAction',
                actorId: 'p',
                abilityKey: ability.key,
                targetIds: [],
            },
            { ...ctx, rules: { ...rules, scales: { list } } }
        );

        return r.messages.map(
            (m) => (m as { params?: { veil?: unknown } }).params?.veil
        );
    };

    it.each(['all', 'allies', 'dm'] as const)(
        'carries the visibility %s',
        (visibleTo) => {
            expect(veils(change('add', 1), visibleTo)).toEqual([visibleTo]);
            expect(veils(check([]), visibleTo)).toEqual([visibleTo]);
        }
    );

    it('veils an unknown scale for the DM, and no check without a scale', () => {
        expect(veils(change('add', 1))).toEqual(['dm']);
        expect(veils(check([]))).toEqual(['dm']);
        expect(
            veils({
                kind: 'check',
                dice: '1d10',
                atLeast: 11,
                success: [],
            } as AnyEffect)
        ).toEqual([undefined]);
    });
});
