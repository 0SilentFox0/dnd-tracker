import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { applyStashAction } from '@/lib/utils/inventory/stash-actions';
import { planPeriod } from '@/systems/wfrpdowntime/rules/plan-period';
import {
    careerLookup,
    gainPeriodIncomes,
    planDowntimePeriod,
} from '@/systems/wfrpdowntime/server/plan-period';
import * as repo from '@/systems/wfrpdowntime/server/repo';

vi.mock('@/systems/wfrpdowntime/server/repo', () => ({
    lockHeroes: vi.fn(),
    lockArtifacts: vi.fn(),
    loadStash: vi.fn(),
}));
vi.mock('@/lib/utils/inventory/stash-actions', () => ({
    applyStashAction: vi.fn(),
}));
vi.mock('@/lib/utils/characters/hero-hp', () => ({
    characterBaseHp: () => ({ total: 20 }),
}));
vi.mock('@/systems/wfrpdowntime/rules/plan-period', () => ({
    planPeriod: vi.fn(),
}));
vi.mock('@/systems/wfrpcareers/server/content/row', () => ({
    toCareerData: (row: { tiers: unknown[] }) => ({ tiers: row.tiers }),
}));

type Tx = Parameters<typeof gainPeriodIncomes>[0];
type Planned = Parameters<typeof gainPeriodIncomes>[2];

const tx = {} as Tx;

const planned = (...rows: object[]) => rows as unknown as Planned;

beforeEach(() => {
    vi.resetAllMocks();
});

describe('careerLookup', () => {
    const lookup = careerLookup([
        { id: 'k1', tiers: [{ status: 'Brass 2', earningSkill: 'trade' }] },
    ] as never);

    it('resolves status, statuses and earning skill of the hero career', () => {
        const state = { careerId: 'k1', tier: 1 };

        expect(lookup({ characteristics: { career: state } } as never)).toEqual(
            {
                status: 'Brass 2',
                career: {
                    state,
                    statuses: ['Brass 2'],
                    earningSkill: 'trade',
                },
            }
        );
    });

    it('is empty without a career or when the row is unknown', () => {
        expect(lookup({ characteristics: {} } as never)).toEqual({});
        expect(
            lookup({
                characteristics: { career: { careerId: 'zz', tier: 1 } },
            } as never)
        ).toEqual({});
    });
});

describe('gainPeriodIncomes', () => {
    it('does not lock or load anything when nobody earned coins', async () => {
        expect(
            await gainPeriodIncomes(tx, 'camp', planned({ id: 'c1' }))
        ).toEqual([]);
        expect(repo.lockArtifacts).not.toHaveBeenCalled();
    });

    it('gains coins for each earner under the artifact lock', async () => {
        vi.mocked(repo.loadStash).mockResolvedValue({} as never);
        vi.mocked(applyStashAction).mockReturnValue({
            ok: true,
            state: { purse: { gp: 1 } },
            log: { kind: 'gain' },
        } as never);

        const incomes = await gainPeriodIncomes(
            tx,
            'camp',
            planned(
                { id: 'c1', coins: { coin: 'sp', amount: 3 } },
                { id: 'c2' }
            )
        );

        expect(repo.lockArtifacts).toHaveBeenCalledWith(tx, 'camp');
        expect(applyStashAction).toHaveBeenCalledTimes(1);
        expect(incomes.map((i) => i.id)).toEqual(['c1']);
    });

    it('409 on purse overflow', async () => {
        vi.mocked(repo.loadStash).mockResolvedValue({} as never);
        vi.mocked(applyStashAction).mockReturnValue({ ok: false } as never);

        await expect(
            gainPeriodIncomes(
                tx,
                'camp',
                planned({ id: 'c1', coins: { coin: 'sp', amount: 3 } })
            )
        ).rejects.toMatchObject({ message: API_ERRORS.MONEY_OVERFLOW });
    });
});

describe('planDowntimePeriod', () => {
    it('locks heroes, plans with fresh locked data and returns incomes', async () => {
        vi.mocked(repo.lockHeroes).mockResolvedValue(
            new Map([
                ['c1', { id: 'c1', resources: { hp: 5 }, characteristics: {} }],
            ]) as never
        );
        vi.mocked(planPeriod).mockReturnValue([{ id: 'c1' }] as never);

        const result = await planDowntimePeriod(tx, {
            campaign: { id: 'camp', rules: { tables: {} } } as never,
            rows: [{ id: 'c1', characteristics: {} }] as never,
            ids: ['c1'],
            careerOf: () => ({ status: 'Brass 1' }),
            stats: new Map(),
            days: 7,
            periodId: 'p1',
        });

        expect(repo.lockHeroes).toHaveBeenCalledWith(tx, ['c1']);

        const input = vi.mocked(planPeriod).mock.calls[0]![0];

        expect(input).toMatchObject({ days: 7, periodId: 'p1' });
        expect(input.heroes[0]).toMatchObject({
            id: 'c1',
            resources: { hp: 5 },
            maxHp: 20,
            status: 'Brass 1',
        });
        expect(result.incomes).toEqual([]);
        expect(result.planned).toHaveLength(1);
    });
});
