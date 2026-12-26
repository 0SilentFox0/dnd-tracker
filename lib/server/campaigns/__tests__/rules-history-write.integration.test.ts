import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { prisma } from '@/lib/db';
import { lockCampaignRow } from '@/lib/server/campaigns/lock';
import {
    type RulesWrite,
    writeCampaignRules,
} from '@/lib/server/campaigns/rules-history/write';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';

const marker = `rules-history-${randomUUID()}`;

const dm = `${marker}-dm`;

const guest = `${marker}-guest`;

const rulesOf = (critOn: number) => ({
    system: { key: 'dnd5e' },
    criticals: { critOn },
});

let campaignId = '';

const stored = async () =>
    (
        await prisma.campaign.findUniqueOrThrow({
            where: { id: campaignId },
            select: { rules: true },
        })
    ).rules;

const versions = () =>
    prisma.campaignRulesVersion.findMany({
        where: { campaignId },
        orderBy: { number: 'asc' },
    });

type Write = Partial<RulesWrite> & { critOn: number };

const writeIn = async (
    tx: Prisma.TransactionClient,
    { critOn, ...rest }: Write,
    now?: Date
) => {
    await lockCampaignRow(tx, campaignId);

    const { rules } = await tx.campaign.findUniqueOrThrow({
        where: { id: campaignId },
        select: { rules: true },
    });

    await writeCampaignRules(
        tx,
        {
            campaignId,
            before: rules,
            after: rulesOf(critOn),
            authorId: dm,
            source: 'dm',
            ...rest,
        },
        now
    );
};

const write = (change: Write, now?: Date) =>
    prisma.$transaction((tx) => writeIn(tx, change, now));

const createCampaign = async (owner: string) =>
    (
        await prisma.campaign.create({
            data: {
                name: marker,
                dmUserId: owner,
                inviteCode: randomUUID(),
                rules: rulesOf(20),
            },
        })
    ).id;

describe.skipIf(!isLocalDevDatabaseEnv())('writeCampaignRules', () => {
    beforeAll(async () => {
        for (const id of [dm, guest])
            await prisma.user.create({
                data: {
                    id,
                    email: `${id}@example.invalid`,
                    displayName: marker,
                },
            });
    });

    beforeEach(async () => {
        await prisma.campaign.deleteMany({ where: { name: marker } });
        campaignId = await createCampaign(dm);
    });

    afterAll(async () => {
        await prisma.campaign.deleteMany({ where: { name: marker } });
        await prisma.user.deleteMany({ where: { displayName: marker } });
    });

    it('records the state before the first change as version 1', async () => {
        await write({ critOn: 19 });

        const rows = await versions();

        expect(rows.map((r) => [r.number, r.source, r.authorId])).toEqual([
            [1, 'initial', null],
            [2, 'dm', dm],
        ]);
        expect(rows[0].rules).toEqual(rulesOf(20));
        expect(rows[1].rules).toEqual(rulesOf(19));
        expect(rows[1].changed).toEqual(['criticals.critOn']);
        expect(rows[1].size).toBe(
            Buffer.byteLength(JSON.stringify(rulesOf(19)))
        );
        expect(await stored()).toEqual(rulesOf(19));
    });

    it('merges a second edit within the window', async () => {
        const start = new Date();

        await write({ critOn: 19 }, start);
        await write(
            {
                critOn: 18,
                after: {
                    ...rulesOf(18),
                    criticals: { critOn: 18, effects: false },
                },
            },
            new Date(start.getTime() + 60_000)
        );

        const rows = await versions();

        expect(rows).toHaveLength(2);
        expect(rows[1].changed).toEqual([
            'criticals.critOn',
            'criticals.effects',
        ]);
        expect(rows[1].createdAt).toEqual(start);
    });

    it('writes nothing when nothing changed', async () => {
        await write({ critOn: 20 });

        expect(await versions()).toEqual([]);
    });

    it('records an edit made past the application as external', async () => {
        await write({ critOn: 19 });
        await prisma.campaign.update({
            where: { id: campaignId },
            data: { rules: rulesOf(15) },
        });
        await write({ critOn: 18 });

        const rows = await versions();

        expect(rows.map((r) => r.source)).toEqual([
            'initial',
            'dm',
            'external',
            'dm',
        ]);
        expect(rows[2].rules).toEqual(rulesOf(15));
        expect(rows[2].authorId).toBeNull();
    });

    it('leaves neither rules nor a version when the transaction fails', async () => {
        await expect(
            prisma.$transaction(async (tx) => {
                await writeIn(tx, { critOn: 19 });
                throw new Error('boom');
            })
        ).rejects.toThrow('boom');

        expect(await stored()).toEqual(rulesOf(20));
        expect(await versions()).toEqual([]);
    });

    it('numbers two parallel writes in a row', async () => {
        await Promise.all([
            write({ critOn: 19, source: 'api' }),
            write({ critOn: 18, source: 'api' }),
        ]);

        expect((await versions()).map((r) => r.number)).toEqual([1, 2, 3]);
    });

    it('goes away with the campaign and survives its author', async () => {
        await write({ critOn: 19, authorId: guest });
        await prisma.user.delete({ where: { id: guest } });

        expect((await versions())[1].authorId).toBeNull();

        await prisma.campaign.delete({ where: { id: campaignId } });

        expect(await versions()).toEqual([]);
    });
});
