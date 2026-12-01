import { describe, expect, it } from 'vitest';

import { RulesetSchema } from '@/lib/utils/rules/schema';
import type { CareerSnapshot } from '@/systems/wfrp/rules/characteristics/keys';
import {
    type Characteristics,
    DEFAULT_CHARACTERISTICS,
} from '@/systems/wfrp/rules/characteristics/keys';
import {
    effectiveStatus,
    hardlyWorkingCoins,
} from '@/systems/wfrp/rules/downtime/career-duty';
import {
    careerDuty,
    dutyOf,
    markOf,
    reduceNearest,
} from '@/systems/wfrp/rules/downtime/plan-period/duty';
import {
    collectOutcomes,
    endeavoursOf,
    runEndeavour,
    sumCoins,
} from '@/systems/wfrp/rules/downtime/plan-period/endeavours';
import {
    finishHero,
    snapshotAfter,
} from '@/systems/wfrp/rules/downtime/plan-period/finish';
import {
    dailyRecovery,
    periodSummary,
    planHero,
} from '@/systems/wfrp/rules/downtime/plan-period/plan-hero';
import type {
    Ctx,
    Outcome,
    PeriodHero,
    PeriodInput,
} from '@/systems/wfrp/rules/downtime/plan-period/types';
import type {
    Ailment,
    DowntimeState,
    Endeavour,
} from '@/systems/wfrp/rules/downtime/types';
import { editionOf } from '@/systems/wfrp/rules/edition/read';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const canonRules = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const hero = (
    id: string,
    downtime?: DowntimeState,
    over: Partial<PeriodHero> = {}
): PeriodHero => {
    const characteristics: Characteristics = {
        ...DEFAULT_CHARACTERISTICS,
        ...(downtime ? { downtime } : {}),
    };

    return { id, resources: {}, characteristics, maxHp: 12, ...over };
};

const inputOf = (
    heroes: PeriodHero[],
    over: Partial<PeriodInput> = {}
): PeriodInput => ({
    heroes,
    days: 1,
    rules: canonRules,
    rng: () => 0.5,
    periodId: 'p1',
    now: '2026-11-30',
    ...over,
});

const ctxOf = (input: PeriodInput, over: Partial<Ctx> = {}): Ctx => {
    const edition = editionOf(input.rules);

    const canon = edition.downtimeModel === 'canon5e';

    return {
        ...collectOutcomes(input, canon),
        input,
        edition,
        canon,
        ...over,
    };
};

const earn: Endeavour = { kind: 'earn', params: { skill: 'charm' } };

const rest: Endeavour = { kind: 'rest', params: {} };

const tend = (patientId: string): Endeavour => ({
    kind: 'tend',
    params: { patientId },
});

const career = (over: Partial<CareerSnapshot> = {}) => ({
    state: { careerId: 'c1', tier: 1 as const, ticks: [] as string[], ...over },
    statuses: ['brass 2'],
    earningSkill: 'charm',
});

describe('endeavoursOf', () => {
    it('legacy keeps the single endeavour', () => {
        const h = hero('a', { ailments: [], endeavour: earn });

        expect(endeavoursOf(h, false)).toEqual([earn]);
        expect(endeavoursOf(hero('b'), false)).toEqual([]);
    });

    it('canon takes the list, falling back to the single one, capped at three', () => {
        const many = hero('a', {
            ailments: [],
            endeavours: [earn, rest, earn, rest],
        } as DowntimeState);

        expect(endeavoursOf(many, true)).toHaveLength(3);

        const single = hero('b', { ailments: [], endeavour: rest });

        expect(endeavoursOf(single, true)).toEqual([rest]);
        expect(endeavoursOf(hero('c'), true)).toEqual([]);
    });
});

describe('sumCoins', () => {
    it('is undefined without coins', () => {
        expect(sumCoins([])).toBeUndefined();
        expect(
            sumCoins([{ summary: { kind: 'rest' }, result: {} }])
        ).toBeUndefined();
    });

    it('adds the amounts in the first coin kind', () => {
        const outcome = (amount: number): Outcome => ({
            summary: { kind: 'earn', coins: { coin: 'ss', amount } } as never,
            result: {},
        });

        expect(sumCoins([outcome(2), outcome(5)])).toEqual({
            coin: 'ss',
            amount: 7,
        });
    });
});

describe('runEndeavour', () => {
    const present = () => true;

    it('skips tending a patient who is gone', () => {
        const h = hero('a');

        const out = runEndeavour(tend('x'), h, inputOf([h]), () => false, 0);

        expect(out).toEqual({
            summary: { kind: 'tend', patientId: 'x', skipped: 'patientAbsent' },
            result: {},
        });
    });

    it('an invalid endeavour only reports its kind', () => {
        const h = hero('a');

        const out = runEndeavour(
            { kind: 'train', params: { kind: 'skill', key: 'nonsense' } },
            h,
            inputOf([h]),
            present,
            0
        );

        expect(out.summary).toEqual({ kind: 'train' });
        expect(out.result).toEqual({});
    });

    it('a DM preset roll serves the first slot only', () => {
        const h = hero('a');

        const input = inputOf([h], { presets: { a: { endeavour: 1 } } });

        const first = runEndeavour(rest, h, input, present, 0);

        const second = runEndeavour(rest, h, input, present, 1);

        expect(first.summary?.kind).toBe('rest');
        expect(second.summary?.kind).toBe('rest');

        const e = { kind: 'earn', params: { skill: 'charm' } } as const;

        const a = runEndeavour(e, h, input, present, 0).summary?.test?.roll;

        const b = runEndeavour(e, h, input, present, 1).summary?.test?.roll;

        expect(a).toBe(1);
        expect(b).not.toBe(1);
    });
});

describe('collectOutcomes', () => {
    it('leaves out the dead and the incapacitated', () => {
        const dead = hero(
            'd',
            { ailments: [], endeavour: earn },
            { resources: { dead: true } }
        );

        const down = hero(
            'i',
            { ailments: [], endeavour: earn },
            { resources: { hp: 0 } }
        );

        const fit = hero('f', { ailments: [], endeavour: earn });

        const { outcomes } = collectOutcomes(inputOf([dead, down, fit]), true);

        expect([...outcomes.keys()]).toEqual(['f']);
    });

    it('heroes without endeavours leave no entry', () => {
        expect(collectOutcomes(inputOf([hero('a')]), true).outcomes.size).toBe(
            0
        );
    });

    it('a tended patient who is dead counts as absent', () => {
        const medic = hero('m', { ailments: [], endeavour: tend('p') });

        const patient = hero('p', undefined, { resources: { dead: true } });

        const { outcomes } = collectOutcomes(inputOf([medic, patient]), true);

        expect(outcomes.get('m')?.[0].summary).toMatchObject({
            skipped: 'patientAbsent',
        });
    });
});

describe('career duty', () => {
    it('markOf keeps standing loss only when present', () => {
        expect(
            markOf({ careerId: 'c', tier: 2, ticks: ['t1', 't2', 't3'] })
        ).toEqual({
            careerId: 'c',
            tier: 2,
            ticks: ['t1', 't2', 't3'],
        });
        expect(
            markOf({
                careerId: 'c',
                tier: 2,
                ticks: ['t1', 't2', 't3'],
                standingLoss: 1,
            })
        ).toMatchObject({
            standingLoss: 1,
        });
    });

    it('reduceNearest shortens only the closest ailment', () => {
        const a = { id: 'a', daysLeft: 5 } as Ailment;

        const b = { id: 'b', daysLeft: 2 } as Ailment;

        expect(reduceNearest([a, b], 1)).toEqual([a, { ...b, daysLeft: 1 }]);
        expect(reduceNearest([a, b], 0)).toEqual([a, b]);
        expect(reduceNearest([], 3)).toEqual([]);
    });

    it('does nothing for a hero without career or status', () => {
        expect(careerDuty(hero('a'), 0, inputOf([]), 'final')).toEqual({});
    });

    it('each earn test regains a Standing level', () => {
        const h = hero('a', undefined, { career: career({ standingLoss: 2 }) });

        const one = careerDuty(h, 1, inputOf([h]), 'final');

        expect(one.career?.standingLoss).toBe(1);

        const two = careerDuty(h, 2, inputOf([h]), 'final');

        expect(two.career?.standingLoss).toBeUndefined();
    });

    it('earning with nothing to regain changes nothing', () => {
        const h = hero('a', undefined, { career: career() });

        expect(careerDuty(h, 1, inputOf([h]), 'final')).toEqual({});
        expect(
            careerDuty(
                hero('b', undefined, { status: 'brass 1' }),
                1,
                inputOf([]),
                'final'
            )
        ).toEqual({});
    });

    it('skipping income is Hardly Working', () => {
        const h = hero('a', undefined, { status: 'silver 2' });

        const duty = careerDuty(h, 0, inputOf([h]), 'final');

        expect(duty.hardlyWorking).toBe(true);
        expect(duty.coins).toEqual(
            hardlyWorkingCoins(effectiveStatus('silver 2'))
        );
        expect(duty.career).toBeUndefined();
    });

    it('top-tier careers also suffer Burdens of Power', () => {
        const h = hero('a', undefined, { career: career({ tier: 4 }) });

        const duty = careerDuty(h, 0, inputOf([h]), 'final');

        expect(duty.hardlyWorking).toBe(true);
        expect(duty.burden).toBeDefined();
        expect(duty.career).toBeDefined();
    });

    it('dutyOf applies only in canon, to the living and the fit', () => {
        const h = hero('a', undefined, { status: 'brass 1' });

        const ctx = ctxOf(inputOf([h]));

        expect(dutyOf(h, ctx, false).hardlyWorking).toBe(true);
        expect(dutyOf(h, ctx, true)).toEqual({});
        expect(dutyOf(h, { ...ctx, canon: false }, false)).toEqual({});
        expect(dutyOf({ ...h, resources: { dead: true } }, ctx, false)).toEqual(
            {}
        );
    });

    it('dutyOf counts only earn endeavours with a test', () => {
        const h = hero(
            'a',
            { ailments: [], endeavour: earn },
            { status: 'brass 1' }
        );

        const ctx = ctxOf(inputOf([h]));

        const tested = {
            ...ctx,
            outcomes: new Map([
                [
                    'a',
                    [
                        {
                            summary: { kind: 'earn', test: { roll: 1 } },
                            result: {},
                        },
                    ],
                ],
            ]),
        } as unknown as Ctx;

        expect(dutyOf(h, tested, false).hardlyWorking).toBeUndefined();

        const untested = {
            ...ctx,
            outcomes: new Map([
                ['a', [{ summary: { kind: 'earn' }, result: {} }]],
            ]),
        } as unknown as Ctx;

        expect(dutyOf(h, untested, false).hardlyWorking).toBe(true);
    });
});

describe('snapshotAfter and finishHero', () => {
    const ailment = { id: 'x', daysLeft: 1 } as Ailment;

    it('snapshotAfter records hp, ailments, training and career', () => {
        const after = snapshotAfter(
            { hp: 7 },
            [ailment],
            { kind: 'skill', key: 'cool', discount: 5 },
            {
                career: {
                    careerId: 'c',
                    tier: 2,
                    ticks: ['t1'],
                    standingLoss: 1,
                },
            }
        );

        expect(after).toEqual({
            hp: 7,
            ailmentIds: ['x'],
            training: { kind: 'skill', key: 'cool', discount: 5 },
            career: { careerId: 'c', tier: 2, standingLoss: 1 },
        });
    });

    it('snapshotAfter omits what is absent', () => {
        expect(snapshotAfter({}, [], undefined, {})).toEqual({
            ailmentIds: [],
        });
    });

    it('finishHero writes the period snapshot and the new career state', () => {
        const h = hero('a');

        const ctx = ctxOf(inputOf([h]));

        const prev: DowntimeState = { ailments: [] };

        const planned = finishHero(
            ctx,
            {
                h,
                prev,
                duty: {
                    career: { careerId: 'c', tier: 1, ticks: [] },
                    coins: { coin: 'cp', amount: 1 },
                },
                before: { ailments: [] },
            },
            { hp: 5 },
            [],
            { healed: 0, ailments: [] }
        );

        const last = planned.characteristics.downtime.lastPeriod;

        expect(last).toMatchObject({ id: 'p1', days: 1, at: '2026-11-30' });
        expect(last?.coins).toEqual({ coin: 'cp', amount: 1 });
        expect(planned.coins).toEqual({ coin: 'cp', amount: 1 });
        expect(planned.characteristics.career).toEqual({
            careerId: 'c',
            tier: 1,
            ticks: [],
        });
        expect(planned.resources).toEqual({ hp: 5 });
    });

    it('finishHero keeps the latest training result of the period', () => {
        const h = hero('a');

        const ctx = ctxOf(inputOf([h]));

        ctx.outcomes.set('a', [
            { result: { training: { kind: 'skill', key: 'a', discount: 5 } } },
            { result: {} },
            { result: { training: { kind: 'skill', key: 'b', discount: 10 } } },
        ] as Outcome[]);

        const planned = finishHero(
            ctx,
            { h, prev: { ailments: [] }, duty: {}, before: { ailments: [] } },
            {},
            [],
            { healed: 0, ailments: [] }
        );

        expect(planned.characteristics.downtime.training?.key).toBe('b');
    });

    it('legacy coins come from the endeavour summary', () => {
        const h = hero('a');

        const input = inputOf([h], { rules: { tables: {} } });

        const ctx = ctxOf(input);

        const planned = finishHero(
            ctx,
            {
                h,
                prev: { ailments: [] },
                duty: { coins: { coin: 'cp', amount: 9 } },
                before: { ailments: [] },
            },
            {},
            [],
            {
                healed: 0,
                ailments: [],
                endeavour: {
                    kind: 'earn',
                    coins: { coin: 'ss', amount: 3 },
                } as never,
            }
        );

        expect(planned.coins).toEqual({ coin: 'ss', amount: 3 });
    });
});

describe('plan-hero parts', () => {
    it('dailyRecovery heals only in canon and never above the maximum', () => {
        const h = hero('a');

        const canon = ctxOf(inputOf([h], { days: 3 }));

        const healed = dailyRecovery(h, canon, 2, 60);

        expect(healed).toBeGreaterThanOrEqual(2);
        expect(healed).toBeLessThanOrEqual(h.maxHp);
        expect(dailyRecovery(h, { ...canon, canon: false }, 2, 60)).toBe(2);
        expect(dailyRecovery(h, canon, h.maxHp, 60)).toBe(h.maxHp);
    });

    it('resting heals at least as much as not resting', () => {
        const resting = hero('r', { ailments: [], endeavour: rest });

        const idle = hero('i');

        const input = inputOf([resting, idle], { days: 4 });

        const ctx = ctxOf(input);

        expect(dailyRecovery(resting, ctx, 0, 40)).toBeGreaterThanOrEqual(
            dailyRecovery(idle, ctx, 0, 40)
        );
    });

    it('periodSummary reports recovery, duty, endeavours and the skip reason', () => {
        const h = hero('a', { ailments: [], endeavour: earn });

        const ctx = ctxOf(inputOf([h]));

        const summary = periodSummary(ctx, {
            h,
            duty: { hardlyWorking: true, burden: { test: 1 } as never },
            incapacitated: true,
            healedNow: 4,
            afterFumble: 6,
            hp: 9,
            report: [],
            event: { wounds: 0 } as never,
        });

        expect(summary).toMatchObject({
            skipped: 'incapacitated',
            healed: 4,
            recovered: 3,
            hardlyWorking: true,
            burden: { test: 1 },
        });
        expect(summary.endeavours).toHaveLength(1);
        expect(summary.endeavour?.kind).toBe('earn');
    });

    it('periodSummary has no recovery when hp did not rise', () => {
        const h = hero('a');

        const summary = periodSummary(ctxOf(inputOf([h])), {
            h,
            duty: {},
            incapacitated: false,
            healedNow: 0,
            afterFumble: 6,
            hp: 6,
            report: [],
            event: {} as never,
        });

        expect(summary.recovered).toBeUndefined();
        expect(summary.skipped).toBeUndefined();
        expect(summary.endeavour).toBeUndefined();
    });

    it('planHero of a dead hero changes nothing but the snapshot', () => {
        const h = hero('a', undefined, { resources: { dead: true, hp: 0 } });

        const out = planHero(h, ctxOf(inputOf([h])));

        expect(out.summary).toEqual({
            skipped: 'dead',
            healed: 0,
            ailments: [],
        });
        expect(out.resources).toBe(h.resources);
    });

    it('canon planHero restores a living hero to full health', () => {
        const h = hero('a', undefined, { resources: { hp: 3 } });

        const out = planHero(
            h,
            ctxOf(inputOf([h], { presets: { a: { event: 5 } } }))
        );

        expect(out.summary.healed).toBe(h.maxHp - 3);
        expect(out.resources.hp ?? h.maxHp).toBeLessThanOrEqual(h.maxHp);
    });
});
