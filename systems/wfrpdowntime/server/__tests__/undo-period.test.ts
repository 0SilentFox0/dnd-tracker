import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { applyStashAction } from '@/lib/utils/inventory/stash-actions';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import * as repo from '@/systems/wfrp/server/downtime/repo';
import {
    checkUndoable,
    planUndo,
} from '@/systems/wfrp/server/downtime/undo-period';

vi.mock('@/systems/wfrp/server/downtime/repo', () => ({
    lockHeroes: vi.fn(),
    lockArtifacts: vi.fn(),
    loadStash: vi.fn(),
}));
vi.mock('@/lib/utils/rules/systems', async (orig) => ({
    ...(await orig<object>()),
    ruleSystemOf: vi.fn(),
}));
vi.mock('@/lib/utils/inventory/stash-actions', () => ({
    applyStashAction: vi.fn(),
}));

type Tx = Parameters<typeof planUndo>[0];
type Campaign = Parameters<typeof planUndo>[1];

const tx = {} as Tx;

const campaign = { id: 'camp', rules: {} } as unknown as Campaign;

const ailment = (daysLeft: number) => ({
    id: 'a1',
    kind: 'injury',
    daysLeft,
    label: 'Leg',
});

const snapshot = (over: object = {}) => ({
    id: 'p1',
    at: '2026-01-01T00:00:00.000Z',
    days: 3,
    before: { hp: 7, ailments: [ailment(5)] },
    after: { hp: 3, ailmentIds: ['a1'] },
    summary: { healed: 5, ailments: [] },
    ...over,
});

const hero = (
    id: string,
    snap: object = snapshot(),
    hp: number | null = 3
) => ({
    id,
    resources: hp === null ? { dead: false } : { hp, dead: false },
    characteristics: {
        downtime: {
            ailments: [ailment(2)],
            endeavour: { kind: 'rest', params: {} },
            lastPeriod: snap,
        },
    },
});

const lock = (...rows: ReturnType<typeof hero>[]) =>
    vi
        .mocked(repo.lockHeroes)
        .mockResolvedValue(
            new Map(rows.map((r) => [r.id, r])) as unknown as Awaited<
                ReturnType<typeof repo.lockHeroes>
            >
        );

beforeEach(() => {
    vi.resetAllMocks();
});

describe('checkUndoable', () => {
    const run = (rows: ReturnType<typeof hero>[], id = 'p1') =>
        checkUndoable(
            new Map(rows.map((r) => [r.id, r])) as never,
            rows.map((r) => r.id),
            id
        );

    it('returns the checked heroes when state matches the snapshot', () => {
        expect(run([hero('c1')])).toHaveLength(1);
    });

    it.each([
        ['missing hero', () => run([hero('c1')].slice(1).concat([]), 'p1')],
        ['other period', () => run([hero('c1')], 'other')],
        ['hp changed', () => run([hero('c1', snapshot(), 9)])],
    ])('stale on %s', (_name, act) => {
        if (_name === 'missing hero')
            expect(() =>
                checkUndoable(new Map() as never, ['c1'], 'p1')
            ).toThrow(WFRP_ERRORS.DOWNTIME_STALE);
        else expect(act).toThrow(WFRP_ERRORS.DOWNTIME_STALE);
    });
});

describe('planUndo', () => {
    it('restores hp and ailments from the snapshot and keeps the endeavour', async () => {
        lock(hero('c1'));

        const { restored, incomes } = await planUndo(
            tx,
            campaign,
            ['c1'],
            'p1'
        );

        expect(incomes).toEqual([]);
        expect(restored).toHaveLength(1);
        expect(restored[0]!.resources).toEqual({ hp: 7, dead: false });
        expect(restored[0]!.downtime).toEqual({
            endeavour: { kind: 'rest', params: {} },
            ailments: [ailment(5)],
        });
        expect(repo.lockArtifacts).not.toHaveBeenCalled();
    });

    it('drops hp when the snapshot had none', async () => {
        lock(
            hero(
                'c1',
                snapshot({
                    after: { ailmentIds: ['a1'] },
                    before: { ailments: [] },
                }),
                null
            )
        );

        const { restored } = await planUndo(tx, campaign, ['c1'], 'p1');

        expect(restored[0]!.resources).toEqual({ dead: false });
    });

    it('refunds coins through a spend and returns the incomes', async () => {
        lock(hero('c1', snapshot({ coins: { coin: 'gp', amount: 2 } })));
        vi.mocked(ruleSystemOf).mockReturnValue({
            currency: { value: { gp: 240 } },
        } as never);
        vi.mocked(repo.loadStash).mockResolvedValue({ purse: {} } as never);
        vi.mocked(applyStashAction).mockReturnValue({
            ok: true,
            state: { purse: { gp: 1 } },
            log: { kind: 'spend' },
        } as never);

        const { incomes } = await planUndo(tx, campaign, ['c1'], 'p1');

        expect(repo.lockArtifacts).toHaveBeenCalledWith(tx, 'camp');
        expect(vi.mocked(applyStashAction).mock.calls[0]![1]).toMatchObject({
            action: 'spend',
            amount: 2,
            coin: 'gp',
        });
        expect(incomes).toEqual([
            { id: 'c1', state: { purse: { gp: 1 } }, log: { kind: 'spend' } },
        ]);
    });

    it('409 stale when the coins can no longer be spent', async () => {
        lock(hero('c1', snapshot({ coins: { coin: 'gp', amount: 2 } })));
        vi.mocked(ruleSystemOf).mockReturnValue({} as never);
        vi.mocked(repo.loadStash).mockResolvedValue({} as never);
        vi.mocked(applyStashAction).mockReturnValue({ ok: false } as never);

        await expect(
            planUndo(tx, campaign, ['c1'], 'p1')
        ).rejects.toMatchObject({ message: WFRP_ERRORS.DOWNTIME_STALE });
    });
});
