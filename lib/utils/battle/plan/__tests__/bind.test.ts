import { describe, expect, it } from 'vitest';

import { bindPlanRefs, slotRef, unbindPlanRefs } from '../bind';

import { participant } from '@/lib/server/battles/__tests__/mutations/fixtures';
import type { BattlePlan, PlanTrigger } from '@/types/battle-plan';

const trigger = (id: string, over: Partial<PlanTrigger> = {}): PlanTrigger => ({
    id,
    label: id,
    mode: 'ask',
    repeat: false,
    enabled: true,
    when: { type: 'roundStart', round: 2 },
    conditions: [],
    actions: [{ type: 'weather', weather: 'rain' }],
    ...over,
});

const plan = (...triggers: PlanTrigger[]): BattlePlan => ({
    triggers,
    state: { fired: {}, pending: [] },
});

const roster = [
    participant('unit1-1-9', { sourceId: 'unit1', instanceNumber: 1 }),
    participant('unit1-2-9', { sourceId: 'unit1', instanceNumber: 2 }),
    participant('char1-0-9', { sourceId: 'char1', instanceNumber: undefined }),
];

describe('bindPlanRefs', () => {
    it('maps unit slot refs to runtime ids', () => {
        const out = bindPlanRefs(
            plan(trigger('t', { when: { type: 'turnStart', participantId: slotRef('unit1', 2) } })),
            roster
        );

        expect(out.plan.triggers[0].when).toEqual({
            type: 'turnStart',
            participantId: 'unit1-2-9',
        });
        expect(out.unbound).toEqual([]);
    });

    it('maps a hero as instance 0 in who, conditions and actions', () => {
        const out = bindPlanRefs(
            plan(
                trigger('t', {
                    when: { type: 'down', who: { participantId: slotRef('char1', 0) } },
                    conditions: [{ type: 'alive', participantId: slotRef('char1', 0) }],
                    actions: [
                        { type: 'revealReserve', participantIds: [slotRef('unit1', 1)] },
                    ],
                })
            ),
            roster
        );

        const t = out.plan.triggers[0];

        expect(t.when).toEqual({ type: 'down', who: { participantId: 'char1-0-9' } });
        expect(t.conditions).toEqual([{ type: 'alive', participantId: 'char1-0-9' }]);
        expect(t.actions[0]).toEqual({
            type: 'revealReserve',
            participantIds: ['unit1-1-9'],
        });
    });

    it('disables a trigger whose slot is missing', () => {
        const out = bindPlanRefs(
            plan(
                trigger('ok'),
                trigger('bad', {
                    when: { type: 'turnStart', participantId: slotRef('unit1', 9) },
                })
            ),
            roster
        );

        expect(out.unbound).toEqual(['bad']);
        expect(out.plan.triggers.map((t) => t.enabled)).toEqual([true, false]);
    });
});

describe('bind and unbind', () => {
    it('disables a trigger whose runtime id is not among the participants', () => {
        const out = bindPlanRefs(
            plan(trigger('stale', { when: { type: 'turnStart', participantId: 'old-run-id' } })),
            roster
        );

        expect(out.unbound).toEqual(['stale']);
        expect(out.plan.triggers[0].enabled).toBe(false);
    });

    it('unbind maps runtime ids back to slots and clears the run state', () => {
        const bound = {
            triggers: [
                trigger('t', { when: { type: 'turnStart', participantId: 'unit1-2-9' } }),
            ],
            state: {
                fired: { t: 1 },
                pending: [{ id: 'p', triggerId: 't', firedAt: { round: 1, seq: 1 } }],
            },
        };

        const out = unbindPlanRefs(bound, roster);

        expect(out.triggers[0].when).toEqual({
            type: 'turnStart',
            participantId: slotRef('unit1', 2),
        });
        expect(out.state).toEqual({ fired: {}, pending: [] });
        expect(bindPlanRefs(out, roster).plan.triggers[0].when).toEqual(bound.triggers[0].when);
    });
});
