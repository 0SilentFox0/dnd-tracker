import { describe, expect, it } from 'vitest';

import {
    battlePlanSchema,
    parsePlan,
    planUpdateBodySchema,
} from '@/lib/schemas/battle-plan';

const action = { type: 'message', text: 'hi', audience: 'all' };

const trigger = (over: Record<string, unknown> = {}) => ({
    id: 't1',
    label: 'L',
    when: { type: 'roundStart', round: 2 },
    conditions: [],
    actions: [action],
    ...over,
});

const plan = (triggers: unknown[]) => ({
    triggers,
    state: { fired: {}, pending: [] },
});

describe('battle plan schemas', () => {
    it('applies defaults', () => {
        const res = battlePlanSchema.parse(plan([trigger()]));

        expect(res.triggers[0]).toMatchObject({
            mode: 'ask',
            repeat: false,
            enabled: true,
        });
    });

    it('rejects 31 triggers', () => {
        const triggers = Array.from({ length: 31 }, (_, i) =>
            trigger({ id: `t${i}` })
        );

        expect(battlePlanSchema.safeParse(plan(triggers)).success).toBe(false);
    });

    it('rejects 0 and 11 actions', () => {
        expect(
            battlePlanSchema.safeParse(plan([trigger({ actions: [] })])).success
        ).toBe(false);
        expect(
            battlePlanSchema.safeParse(
                plan([trigger({ actions: Array(11).fill(action) })])
            ).success
        ).toBe(false);
    });

    it.each([0, 100])('rejects percent %i', (percent) => {
        const when = { type: 'hpCrossBelow', who: 'any', percent };

        expect(
            battlePlanSchema.safeParse(plan([trigger({ when })])).success
        ).toBe(false);
    });

    it('rejects data: background in stored plan, accepts it in update body', () => {
        const bg = {
            type: 'background',
            url: 'data:image/png;base64,AA==',
        };

        const t = trigger({ actions: [bg] });

        expect(battlePlanSchema.safeParse(plan([t])).success).toBe(false);
        expect(planUpdateBodySchema.safeParse({ triggers: [t] }).success).toBe(
            true
        );
    });

    it('accepts https and /battle-maps/ backgrounds in stored plan', () => {
        for (const url of ['https://x.io/a.png', '/battle-maps/a.webp']) {
            const t = trigger({ actions: [{ type: 'background', url }] });

            expect(battlePlanSchema.safeParse(plan([t])).success).toBe(true);
        }
    });

    it('rejects message text over 500', () => {
        const t = trigger({
            actions: [{ ...action, text: 'x'.repeat(501) }],
        });

        expect(battlePlanSchema.safeParse(plan([t])).success).toBe(false);
    });

    it('parsePlan returns null on garbage', () => {
        expect(parsePlan({ garbage: true })).toBeNull();
        expect(parsePlan(null)).toBeNull();
    });
});
