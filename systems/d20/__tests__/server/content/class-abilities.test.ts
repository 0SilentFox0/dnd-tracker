import { beforeAll, describe, expect, it, vi } from 'vitest';

const findFirst = vi.hoisted(() => vi.fn());

vi.mock('@/lib/db', () => ({ prisma: { gameClass: { findFirst } } }));

import type { Actor } from '@/lib/utils/api/access/actor';

const actor: Actor = {
    campaignId: 'c1',
    userId: 'u1',
    isDM: true,
    via: 'session',
    scopes: null,
};

const ability = (id: string) => ({
    id,
    name: id,
    trigger: { event: 'passive' },
    effects: [
        { kind: 'damageBonus', filter: { kind: 'melee' }, percent: 10 },
    ],
});

type Ops = typeof import('@/lib/server/content/operations/service');

let ops: Ops;

beforeAll(async () => {
    ops = await import('@/lib/server/content/operations/service');
}, 30_000);

const read = () =>
    ops.runContentOperation('abilities.get', actor, {
        kind: 'class',
        ownerId: 'cls',
    }) as Promise<{ abilities: { id: string }[] }>;

describe('abilities.get of a class', () => {
    it('lists the features of the class, then those of its subclasses', async () => {
        findFirst.mockResolvedValue({
            id: 'cls',
            campaignId: 'c1',
            features: [
                { level: 1, abilities: [ability('a')] },
                { level: 2, abilities: [ability('b')] },
            ],
            subclasses: [
                {
                    id: 'sub',
                    name: 'Sub',
                    features: [{ level: 3, abilities: [ability('c')] }],
                },
            ],
        });

        expect((await read()).abilities.map((a) => a.id)).toEqual([
            'a',
            'b',
            'c',
        ]);
        expect(findFirst).toHaveBeenCalledWith({
            where: { id: 'cls', campaignId: 'c1' },
        });
    });

    it('answers 404 for a class of another campaign', async () => {
        findFirst.mockResolvedValue(null);

        await expect(read()).rejects.toMatchObject({ status: 404 });
    });
});
