import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    battlePlanSchema,
    parsePlan,
    planUpdateBodySchema,
} from '@/lib/schemas/battle/plan';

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

    it('parsePlan leaves out only the trigger it cannot read', () => {
        const stored = {
            triggers: [trigger({ id: 'a' }), { id: 'b', when: 'gone' }],
            state: { fired: { a: 2 } },
        };

        const read = parsePlan(stored);

        expect(read?.triggers.map((t) => t.id)).toEqual(['a']);
        expect(read?.state.fired).toEqual({ a: 2 });
    });

    it('parsePlan returns null on garbage', () => {
        expect(parsePlan({ garbage: true })).toBeNull();
        expect(parsePlan(null)).toBeNull();
    });
});

describe('plan background url gate', () => {
    const bg = (url: string) =>
        plan([trigger({ actions: [{ type: 'background', url }] })]);

    const local =
        'http://127.0.0.1:54321/storage/v1/object/public/battle-maps/x.png';

    afterEach(() => vi.unstubAllEnvs());

    it('accepts a local storage url outside production deployments', () => {
        vi.stubEnv('NODE_ENV', 'production');
        vi.stubEnv('VERCEL_ENV', '');
        expect(battlePlanSchema.safeParse(bg(local)).success).toBe(true);
    });

    it('rejects it as input on a production deployment, still accepts https', () => {
        vi.stubEnv('VERCEL_ENV', 'production');
        expect(
            battlePlanSchema.safeParse(bg('https://s.example/x.png')).success
        ).toBe(true);
        expect(
            planUpdateBodySchema.safeParse({
                triggers: [
                    JSON.parse(
                        JSON.stringify(
                            trigger({
                                actions: [{ type: 'background', url: local }],
                            })
                        )
                    ),
                ],
            }).success
        ).toBe(false);
    });

    it('keeps a stored plan with a local url on read in production', () => {
        vi.stubEnv('VERCEL_ENV', 'production');
        expect(parsePlan(bg(local))).not.toBeNull();
    });

    it('never accepts a data url on read', () => {
        expect(
            parsePlan(bg('data:image/png;base64,AAAA'))
        ).toBeNull();
    });
});
