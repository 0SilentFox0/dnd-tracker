import { describe, expect, it } from 'vitest';

import type { PlanCtx } from '../actions';
import { evaluatePlan } from '../evaluate';
import type { PlanFrame } from '../events';

import { ParticipantSide } from '@/lib/constants/battle';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import type { MutationResult } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';
import {
    type BattlePlan,
    EMPTY_PLAN_STATE,
    type PlanTrigger,
} from '@/types/battle-plan';

const hurt = (id: string, hp: number, side = ParticipantSide.ENEMY) => {
    const p = placed(id, { side });

    return {
        ...p,
        combatStats: { ...p.combatStats, maxHp: 100, currentHp: hp },
    } as BattleParticipant;
};

const ctx: PlanCtx = {
    round: 1,
    turnIndex: 0,
    map: testMap(),
    rules: DEFAULT_RULES,
    rng: () => 0.5,
    seq: 7,
    newId: () => 'pid',
};

const frame = (participants: BattleParticipant[]): PlanFrame => ({
    participants,
    round: 1,
    turnIndex: 0,
});

const result = (participants: BattleParticipant[]): MutationResult => ({
    participants,
    pending: [],
    events: [],
});

const trig = (over: Partial<PlanTrigger> = {}): PlanTrigger => ({
    id: 't1',
    label: 'Rain',
    mode: 'auto',
    repeat: false,
    enabled: true,
    when: { type: 'hpCrossBelow', who: { side: 'enemy' }, percent: 50 },
    conditions: [],
    actions: [{ type: 'weather', weather: 'rain' }],
    ...over,
});

const plan = (...triggers: PlanTrigger[]): BattlePlan => ({
    triggers,
    state: { ...EMPTY_PLAN_STATE, fired: {}, pending: [] },
});

const before = frame([hurt('gob', 100)]);

const after = () => result([hurt('gob', 40)]);

describe('evaluatePlan', () => {
    it('returns the result untouched without a plan', () => {
        const r = after();

        expect(evaluatePlan(before, r, null, ctx)).toEqual({ result: r, effects: {} });
    });

    it('runs auto actions, counts firing and logs a dm-only row', () => {
        const out = evaluatePlan(before, after(), plan(trig()), ctx);

        expect(out.result.scene?.map?.weather).toBe('rain');
        expect(out.plan?.state.fired.t1).toBe(1);
        expect(out.result.events[0].details?.dmOnly).toBe(true);
    });

    it('ask mode queues a pending item and does not run actions', () => {
        const out = evaluatePlan(before, after(), plan(trig({ mode: 'ask' })), ctx);

        expect(out.result.scene?.map).toBeUndefined();
        expect(out.plan?.state.fired.t1).toBe(1);
        expect(out.plan?.state.pending).toEqual([
            { id: 'pid', triggerId: 't1', firedAt: { round: 1, seq: 7 } },
        ]);
        expect(out.result.events[0].details?.dmOnly).toBe(true);
    });

    it('fires once unless repeat is set', () => {
        const fired = { ...plan(trig()), state: { fired: { t1: 1 }, pending: [] } };

        expect(evaluatePlan(before, after(), fired, ctx).plan).toBeUndefined();

        const repeating = plan(trig({ repeat: true }));

        repeating.state.fired.t1 = 1;
        expect(evaluatePlan(before, after(), repeating, ctx).plan?.state.fired.t1).toBe(2);
    });

    it('skips disabled triggers and false conditions', () => {
        expect(
            evaluatePlan(before, after(), plan(trig({ enabled: false })), ctx).plan
        ).toBeUndefined();
        expect(
            evaluatePlan(
                before,
                after(),
                plan(trig({ conditions: [{ type: 'roundAtLeast', n: 5 }] })),
                ctx
            ).plan
        ).toBeUndefined();
    });

    it('does not chain: plan actions do not raise new events in the same mutation', () => {
        const reserve = { ...placed('res'), battleData: { ...placed('res').battleData, reserved: true } } as BattleParticipant;

        const r: MutationResult = { ...after(), pending: [reserve] };

        const first = trig({
            when: { type: 'hpCrossBelow', who: { side: 'enemy' }, percent: 50 },
            actions: [{ type: 'revealReserve', participantIds: ['res'] }],
        });

        const second = trig({
            id: 't2',
            when: { type: 'roundStart', round: 99 },
        });

        const out = evaluatePlan(before, r, plan(first, second), ctx);

        expect(out.plan?.state.fired.t1).toBe(1);
        expect(out.plan?.state.fired.t2).toBeUndefined();
    });

    it('fires every trigger matching one event, in list order', () => {
        const out = evaluatePlan(
            before,
            after(),
            plan(
                trig({ id: 'a', label: 'A' }),
                trig({ id: 'b', label: 'B', actions: [{ type: 'audio', trackId: 't' }] })
            ),
            ctx
        );

        expect(Object.keys(out.plan?.state.fired ?? {})).toEqual(['a', 'b']);
        expect(out.effects.audio).toEqual({ action: 'play', trackId: 't' });
        expect(out.result.events.map((e) => e.details?.log)).toHaveLength(2);
    });

    it('returns no plan when nothing changed', () => {
        const out = evaluatePlan(before, result([hurt('gob', 100)]), plan(trig()), ctx);

        expect(out.plan).toBeUndefined();
    });
});
