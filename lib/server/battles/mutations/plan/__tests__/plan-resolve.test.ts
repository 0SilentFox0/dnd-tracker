import { describe, expect, it } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { context, participant } from '@/lib/server/battles/__tests__/mutations/fixtures';
import { planResolveMutation } from '@/lib/server/battles/mutations/plan/plan-resolve-mutation';
import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import type { BattlePlan } from '@/types/battle-plan';

const plan = (): BattlePlan => ({
    triggers: [
        {
            id: 't',
            label: 'Storm',
            mode: 'ask',
            repeat: false,
            enabled: true,
            when: { type: 'roundStart', round: 2 },
            conditions: [],
            actions: [
                { type: 'weather', weather: 'rain' },
                { type: 'message', text: 'boom', audience: 'dm' },
                { type: 'audio', trackId: 'tr1' },
            ],
        },
    ],
    state: {
        fired: { t: 1 },
        pending: [{ id: 'item', triggerId: 't', firedAt: { round: 2, seq: 1 } }],
    },
});

const ctx = () => {
    const c = context({ isDM: true });

    c.meta.map = testMap();
    c.meta.plan = plan();

    return c;
};

const log = (events: unknown[]) => JSON.stringify(events);

describe('plan-resolve', () => {
    it('applies all actions and removes the item', () => {
        const out = planResolveMutation(ctx(), { itemId: 'item', apply: 'all' });

        expect(out.scene?.map?.weather).toBe('rain');
        expect(out.scene?.plan?.state.pending).toEqual([]);
        expect(out.planAudio).toEqual({ action: 'play', trackId: 'tr1' });
        expect(log(out.events)).toContain('battleLog.dm.planApplied');
    });

    it('applies none', () => {
        const out = planResolveMutation(ctx(), { itemId: 'item', apply: 'none' });

        expect(out.scene?.map).toBeUndefined();
        expect(out.scene?.plan?.state.pending).toEqual([]);
        expect(log(out.events)).toContain('battleLog.dm.planDeclined');
    });

    it('applies the chosen indexes only', () => {
        const out = planResolveMutation(ctx(), { itemId: 'item', apply: [1] });

        expect(out.scene?.map).toBeUndefined();
        expect(log(out.events)).toContain('boom');
        expect(out.planAudio).toBeUndefined();
    });

    it('skips an action on a gone participant with a log row, no error', () => {
        const c = ctx();

        (c.meta.plan as BattlePlan).triggers[0].actions = [
            { type: 'revealReserve', participantIds: ['gone'] },
        ];

        const out = planResolveMutation(c, { itemId: 'item', apply: 'all' });

        expect(log(out.events)).toContain('battleLog.dm.planSkipped');
        expect(out.scene?.plan?.state.pending).toEqual([]);
    });

    it('drops the item without actions when its trigger was deleted', () => {
        const c = ctx();

        (c.meta.plan as BattlePlan).triggers = [];

        const out = planResolveMutation(c, { itemId: 'item', apply: 'all' });

        expect(out.events).toEqual([]);
        expect(out.scene?.plan?.state.pending).toEqual([]);
    });

    it('404s on an unknown item', () => {
        expect(() =>
            planResolveMutation(ctx(), { itemId: 'zzz', apply: 'all' })
        ).toThrow(expect.objectContaining({
            status: 404,
            message: API_ERRORS.BATTLE_PLAN_ITEM_NOT_FOUND,
        }));
    });

    it('keeps participants untouched', () => {
        const c = ctx();

        c.participants = [participant('a')];

        expect(planResolveMutation(c, { itemId: 'item', apply: 'none' }).participants).toBe(
            c.participants
        );
    });
});
