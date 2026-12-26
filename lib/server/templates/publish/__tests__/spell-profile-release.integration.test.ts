import { Prisma, PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { contentLayer } from '@/lib/db/content-layer';
import { deleteTemplateBaseRows } from '@/lib/server/campaigns/lifecycle/delete-campaign-rows';
import { runContentWriteContext } from '@/lib/server/content/write-context';
import { readSpellProfile } from '@/lib/server/spells/profile-store';
import {
    latestPublishedVersion,
    publishTemplateVersion,
} from '@/lib/server/templates/publish/publish';
import {
    isLocalDevDatabaseEnv,
    singleConnectionDatabaseUrl,
} from '@/lib/server/test-support/local-db';

const raw = new PrismaClient({
    datasources: { db: { url: singleConnectionDatabaseUrl('DATABASE_URL') } },
});

const db = raw.$extends(contentLayer());

const marker = `uprof-${randomUUID()}`;

const ids = {
    user: marker,
    tpl: `${marker}-tpl`,
    layered: `${marker}-layered`,
    spell: `${marker}-spell`,
};

const doc = (t: string) => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: t }] }],
});

const publish = () =>
    db.$transaction(
        (extended) => {
            const tx = extended as unknown as Prisma.TransactionClient;

            return runContentWriteContext(ids.tpl, tx, () =>
                publishTemplateVersion(tx, ids.tpl)
            );
        },
        { timeout: 60_000 }
    );

const rows = () =>
    raw.spellProfileRelease.findMany({
        where: { sourceCampaignId: ids.tpl },
        orderBy: { validFrom: 'asc' },
    });

const setLore = (t: string) =>
    raw.spellProfile.upsert({
        where: {
            campaignId_spellId: { campaignId: ids.tpl, spellId: ids.spell },
        },
        create: { campaignId: ids.tpl, spellId: ids.spell, lore: doc(t) },
        update: { lore: doc(t) },
    });

describe.skipIf(!isLocalDevDatabaseEnv())('spell profile release', () => {
    beforeAll(async () => {
        await raw.user.create({
            data: {
                id: ids.user,
                email: `${marker}@example.invalid`,
                displayName: marker,
            },
        });

        await raw.campaign.createMany({
            data: [
                { id: ids.tpl, kind: 'template' },
                { id: ids.layered, kind: 'campaign' },
            ].map(({ id, kind }) => ({
                id,
                name: id,
                dmUserId: ids.user,
                inviteCode: randomUUID(),
                kind,
                rules: { system: { key: 'homm' } },
            })),
        });

        await raw.spell.create({
            data: { id: ids.spell, campaignId: ids.tpl, name: 'spell',
                type: 'test',
                damageType: 'none',
            },
        });
        await setLore('one');
    });

    afterAll(async () => {
        await raw.spellProfileRelease.deleteMany({
            where: { sourceCampaignId: { startsWith: marker } },
        });
        await raw.spellBase.deleteMany({
            where: { sourceCampaignId: { startsWith: marker } },
        });
        await raw.spell.deleteMany({
            where: { campaignId: { startsWith: marker } },
        });
        await raw.campaign.deleteMany({ where: { id: { startsWith: marker } } });
        await raw.user.delete({ where: { id: ids.user } });
        await raw.$disconnect();
    });

    it('first publish opens the profile row at v1', async () => {
        expect((await publish()).version).toBe(1);

        const [row] = await rows();

        expect(row).toMatchObject({
            spellId: ids.spell,
            validFrom: 1,
            validTo: null,
        });
    });

    it('republishing unchanged keeps the version and rows', async () => {
        expect((await publish()).version).toBe(1);
        expect(await rows()).toHaveLength(1);
    });

    it('a lore change bumps the version and rolls the row', async () => {
        await setLore('two');

        expect((await publish()).version).toBe(2);
        expect(
            (await rows()).map((r) => [r.validFrom, r.validTo])
        ).toEqual([
            [1, 2],
            [2, null],
        ]);
        expect(await latestPublishedVersion(raw, ids.tpl)).toBe(2);
    });

    it('a layered campaign reads the profile of its baseVersion', async () => {
        const read = async (baseVersion: number) => {
            await raw.campaign.update({
                where: { id: ids.layered },
                data: { baseSourceId: ids.tpl, baseVersion },
            });

            return readSpellProfile(ids.layered, ids.spell);
        };

        expect((await read(1)).lore).toEqual(doc('one'));
        expect((await read(2)).lore).toEqual(doc('two'));
    });

    it('a deleted profile closes the open row', async () => {
        await raw.spellProfile.deleteMany({ where: { campaignId: ids.tpl } });

        expect((await publish()).version).toBe(3);
        expect((await rows()).at(-1)).toMatchObject({ validTo: 3 });
    });

    it('deleting the template base rows removes its profile rows', async () => {
        await raw.$transaction((tx) => deleteTemplateBaseRows(tx, [ids.tpl]));

        expect(await rows()).toHaveLength(0);
    });
});
