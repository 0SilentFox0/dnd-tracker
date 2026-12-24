import { Prisma } from '@prisma/client';
import { beforeEach, describe, expect, it } from 'vitest';

import { memoryDb } from './helpers/memory-db';

type Args = Record<string, unknown>;

type Delegate = Record<
    | 'create'
    | 'createMany'
    | 'findMany'
    | 'findUnique'
    | 'update'
    | 'updateMany'
    | 'deleteMany',
    (args?: Args) => Promise<unknown>
>;

type LooseDb = Record<'user' | 'campaign' | 'character', Delegate> & {
    $transaction(work: unknown): Promise<unknown>;
};

const looseDb = () => memoryDb() as unknown as LooseDb;

const user = (id: string, displayName = 'x') => ({
    id,
    email: `${id}@b.c`,
    displayName,
});

const hero = {
    id: 'h',
    campaignId: 'c',
    type: 'npc_hero',
    name: 'x',
    controlledBy: '',
    class: '',
    race: '',
};

describe('memory db refuses what Prisma refuses', () => {
    let db: LooseDb;

    beforeEach(async () => {
        db = looseDb();
        await db.user.create({ data: user('u') });
    });

    it.each<[string, (d: LooseDb) => Promise<unknown>]>([
        [
            'an unknown column in create',
            (d) => d.user.create({ data: { ...user('v'), nope: 1 } }),
        ],
        [
            'an unknown column in update',
            (d) => d.user.update({ where: { id: 'u' }, data: { nope: 1 } }),
        ],
        [
            'an unknown column in updateMany that finds no row',
            (d) => d.user.updateMany({ where: { id: '-' }, data: { nope: 1 } }),
        ],
        [
            'an unknown column in where',
            (d) => d.user.findMany({ where: { nope: 1 } }),
        ],
        [
            'an unknown column in OR',
            (d) =>
                d.user.findMany({ where: { OR: [{ id: 'u' }, { nope: 1 }] } }),
        ],
        [
            'an unknown column in deleteMany',
            (d) => d.user.deleteMany({ where: { nope: 1 } }),
        ],
        [
            'an unknown column in select, without a row',
            (d) =>
                d.user.findUnique({ where: { id: '-' }, select: { nope: true } }),
        ],
        [
            'an unknown column in the select of create',
            (d) => d.user.create({ data: user('v'), select: { nope: true } }),
        ],
        [
            'an unknown column in orderBy',
            (d) => d.user.findMany({ orderBy: { nope: 'asc' } }),
        ],
        [
            'a column in include',
            (d) => d.user.findMany({ include: { email: true } }),
        ],
        [
            'null in a required column of create',
            (d) => d.user.create({ data: { ...user('v'), email: null } }),
        ],
        [
            'null in a required column of update',
            (d) => d.user.update({ where: { id: 'u' }, data: { email: null } }),
        ],
        [
            'a missing required column',
            (d) => d.user.create({ data: { id: 'v' } }),
        ],
        [
            'a second row with the same primary key',
            (d) => d.user.create({ data: { ...user('u'), email: 'z@b.c' } }),
        ],
        [
            'a primary key taken by an update',
            async (d) => {
                await d.user.create({ data: user('v') });
                await d.user.update({ where: { id: 'v' }, data: { id: 'u' } });
            },
        ],
        [
            'an update of a row that is not there',
            (d) => d.user.update({ where: { id: '-' }, data: {} }),
        ],
    ])('%s', (_, run) => expect(run(db)).rejects.toThrow(/^memory db: /));

    it('keeps the rows of a refused createMany and update out', async () => {
        await expect(
            db.user.createMany({ data: [user('a'), user('u')] })
        ).rejects.toThrow();
        await expect(
            db.user.updateMany({ data: { displayName: 'y', email: null } })
        ).rejects.toThrow();

        expect(await db.user.findMany()).toMatchObject([user('u')]);
    });
});

describe('memory db does not guess', () => {
    it.each<[string, Args]>([
        ['NOT', { where: { NOT: { id: 'u' } } }],
        ['a filter operator', { where: { email: { contains: 'b' } } }],
        ['an operator beside in', { where: { id: { in: ['u'], not: 'u' } } }],
        ['a filter by relation', { where: { dmCampaigns: { some: {} } } }],
        ['skip', { skip: 1 }],
        ['distinct', { distinct: ['email'] }],
        ['a take from the end', { take: -1 }],
        ['orderBy with nulls', { orderBy: { id: { sort: 'asc' } } }],
    ])('%s is refused', (_, args) =>
        expect(looseDb().user.findMany(args)).rejects.toThrow(/^memory db: /)
    );

    it('an unknown change of a number is refused', async () => {
        const db = looseDb();

        await db.character.create({ data: hero });

        await expect(
            db.character.update({
                where: { id: 'h' },
                data: { level: { decrement: 1 } },
            })
        ).rejects.toThrow(/^memory db: /);
        await db.character.update({
            where: { id: 'h' },
            data: { level: { increment: 2 } },
        });

        expect(await db.character.findMany()).toMatchObject([{ level: 3 }]);
    });

    it('a transaction of a list is refused', () =>
        expect(looseDb().$transaction([])).rejects.toThrow(/^memory db: /));
});

describe('memory db', () => {
    it('AND, OR and in filter', async () => {
        const db = looseDb();

        await db.user.createMany({ data: [user('a'), user('b'), user('c')] });

        const ids = async (where: Args) =>
            ((await db.user.findMany({ where })) as { id: string }[]).map(
                (row) => row.id
            );

        expect(await ids({ AND: [{ id: 'a' }, { displayName: 'x' }] })).toEqual(
            ['a']
        );
        expect(await ids({ AND: { id: 'b' }, displayName: '-' })).toEqual([]);
        expect(await ids({ OR: [{ id: 'a' }, { id: 'c' }] })).toEqual([
            'a',
            'c',
        ]);
        expect(await ids({ id: { in: ['b', 'c'] } })).toEqual(['b', 'c']);
    });

    it('orderBy sorts by several columns before take', async () => {
        const db = looseDb();

        await db.user.createMany({
            data: [user('b', '2'), user('a', '1'), user('c', '2')],
        });

        const ids = async (args: Args) =>
            ((await db.user.findMany(args)) as { id: string }[]).map(
                (row) => row.id
            );

        expect(await ids({ orderBy: { id: 'asc' } })).toEqual(['a', 'b', 'c']);
        expect(
            await ids({ orderBy: [{ displayName: 'desc' }, { id: 'desc' }] })
        ).toEqual(['c', 'b', 'a']);
        expect(await ids({ orderBy: { id: 'desc' }, take: 1 })).toEqual(['c']);
    });

    it('a failed transaction leaves nothing behind', async () => {
        const db = looseDb();

        await db.user.create({ data: user('u') });

        await expect(
            db.$transaction(async (tx: LooseDb) => {
                await tx.user.create({ data: user('v') });
                await tx.user.update({
                    where: { id: 'u' },
                    data: { displayName: 'changed' },
                });
                throw new Error('stop');
            })
        ).rejects.toThrow('stop');

        expect(await db.user.findMany()).toMatchObject([user('u')]);
    });

    it('update returns the row also when the filter no longer matches', async () => {
        const db = looseDb();

        await db.user.create({ data: user('u', 'old') });

        expect(
            await db.user.update({
                where: { id: 'u', displayName: 'old' },
                data: { displayName: 'new' },
                select: { displayName: true },
            })
        ).toEqual({ displayName: 'new' });
    });

    it('omit leaves a column out of the answer; not together with select', async () => {
        const db = looseDb();

        await db.user.create({ data: user('u') });

        const [found] = (await db.user.findMany({
            omit: { email: true },
        })) as Args[];

        expect(found).toHaveProperty('displayName', 'x');
        expect(found).not.toHaveProperty('email');
        await expect(
            db.user.findMany({ omit: { email: true }, select: { id: true } })
        ).rejects.toThrow(/^memory db: /);
        await expect(
            db.user.findMany({ omit: { nope: true } })
        ).rejects.toThrow(/^memory db: /);
    });

    it('filters by a relation to one', async () => {
        const db = looseDb();

        await db.user.createMany({ data: [user('u'), user('v')] });
        await db.campaign.createMany({
            data: [
                { id: 'c', name: 'n', inviteCode: '1', dmUserId: 'u' },
                { id: 'd', name: 'n', inviteCode: '2', dmUserId: 'v' },
            ],
        });

        const found = (dm: Args) =>
            db.campaign.findMany({ where: { dm }, select: { id: true } });

        expect(await found({ email: 'v@b.c' })).toEqual([{ id: 'd' }]);
        await expect(found({ nope: 1 })).rejects.toThrow(/^memory db: /);
    });

    it('DbNull and JsonNull are stored as null, DbNull not in a required column', async () => {
        const db = looseDb();

        await db.user.create({
            data: { ...user('u'), diceStyle: Prisma.DbNull },
        });
        await db.character.create({
            data: { ...hero, characteristics: Prisma.JsonNull },
        });

        expect(await db.user.findMany()).toMatchObject([{ diceStyle: null }]);
        expect(await db.character.findMany()).toMatchObject([
            { characteristics: null },
        ]);
        await expect(
            db.character.update({
                where: { id: 'h' },
                data: { characteristics: Prisma.DbNull },
            })
        ).rejects.toThrow(/^memory db: /);
    });
});
