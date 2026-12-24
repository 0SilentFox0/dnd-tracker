import { describe, expect, it } from 'vitest';

import { planRefIssues, prunePlanState, rosterOf } from '../validate';

import { BattleStatus, ParticipantSide,ParticipantSourceType } from '@/lib/constants/battle';
import { participant } from '@/lib/server/battles/__tests__/mutations/fixtures';
import type { PlanTrigger } from '@/types/battle-plan';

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

const setup = [
    { id: 'char1', type: ParticipantSourceType.CHARACTER, side: ParticipantSide.ALLY },
    {
        id: 'unit1',
        type: ParticipantSourceType.UNIT,
        side: ParticipantSide.ENEMY,
        quantity: 3,
        reserved: 1,
    },
];

describe('rosterOf', () => {
    it('builds slot refs for a prepared battle', () => {
        const roster = rosterOf(BattleStatus.PREPARED, { participants: [], pending: [], setup });

        expect([...roster.refs]).toEqual([
            'slot:char1:0',
            'slot:unit1:1',
            'slot:unit1:2',
            'slot:unit1:3',
        ]);
        expect([...roster.reserve]).toEqual(['slot:unit1:3']);
    });

    it('a unit in two rows has a slot of its own for each creature', () => {
        const unit = { id: 'u', type: ParticipantSourceType.UNIT };

        const roster = rosterOf(BattleStatus.PREPARED, {
            participants: [],
            pending: [],
            setup: [
                { ...unit, side: ParticipantSide.ALLY },
                { ...unit, side: ParticipantSide.ENEMY, quantity: 2 },
            ],
        });

        expect([...roster.refs]).toEqual(['slot:u:1', 'slot:u:2', 'slot:u:3']);
    });

    it('uses runtime ids for an active battle', () => {
        const roster = rosterOf(BattleStatus.ACTIVE, {
            participants: [participant('a')],
            pending: [participant('r', {}, { battleData: { reserved: true } as never }), participant('s')],
            setup: [],
        });

        expect([...roster.refs].sort()).toEqual(['a', 'r', 's']);
        expect([...roster.reserve]).toEqual(['r']);
    });
});

describe('planRefIssues', () => {
    const roster = { refs: new Set(['a', 'r']), reserve: new Set(['r']) };

    it('reports an unknown ref with its path', () => {
        const issues = planRefIssues(
            [trigger('t', { when: { type: 'turnStart', participantId: 'zzz' } })],
            roster
        );

        expect(issues).toEqual([
            { path: ['triggers', 0, 'when', 'participantId'], ref: 'zzz' },
        ]);
    });

    it('requires revealReserve ids to be in the reserve', () => {
        const issues = planRefIssues(
            [
                trigger('t', {
                    actions: [{ type: 'revealReserve', participantIds: ['r', 'a'] }],
                }),
            ],
            roster
        );

        expect(issues).toEqual([
            { path: ['triggers', 0, 'actions', 0, 'participantIds', 1], ref: 'a' },
        ]);
    });

    it('checks who and condition refs', () => {
        const issues = planRefIssues(
            [
                trigger('t', {
                    when: { type: 'dead', who: { participantId: 'x' } },
                    conditions: [{ type: 'alive', participantId: 'a' }],
                }),
            ],
            roster
        );

        expect(issues).toHaveLength(1);
        expect(issues[0].ref).toBe('x');
    });
});

describe('prunePlanState', () => {
    it('drops fired and pending of removed triggers', () => {
        const state = prunePlanState(
            {
                fired: { keep: 1, gone: 2 },
                pending: [
                    { id: 'p1', triggerId: 'keep', firedAt: { round: 1, seq: 1 } },
                    { id: 'p2', triggerId: 'gone', firedAt: { round: 1, seq: 2 } },
                ],
            },
            [trigger('keep')]
        );

        expect(state.fired).toEqual({ keep: 1 });
        expect(state.pending.map((p) => p.id)).toEqual(['p1']);
    });
});

describe('planRefIssues with a stored plan', () => {
    const roster = { refs: new Set(['a']), reserve: new Set<string>() };

    const spentReveal = trigger('t', {
        actions: [{ type: 'revealReserve', participantIds: ['gone'] }],
    });

    const stored = {
        triggers: [spentReveal],
        state: { fired: { t: 1 }, pending: [] },
    };

    it('keeps refs already stored and skips spent one-shot triggers', () => {
        expect(planRefIssues([spentReveal], roster, stored)).toEqual([]);
        expect(
            planRefIssues([{ ...spentReveal, repeat: true }], roster, {
                ...stored,
                state: { fired: {}, pending: [] },
            })
        ).toEqual([]);
    });

    it('still rejects a new unknown ref', () => {
        const fresh = trigger('n', {
            when: { type: 'turnStart', participantId: 'zzz' },
        });

        expect(planRefIssues([fresh], roster, stored)).toHaveLength(1);
    });
});
