import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { contentLayer, invalidateCampaignLayer } from '@/lib/db/content-layer';
import { createScopedDatabase } from '@/lib/server/content/write-context';
import {
    isLocalDevDatabaseEnv,
    singleConnectionDatabaseUrl,
} from '@/lib/server/test-support/local-db';

const raw = new PrismaClient({
    datasources: { db: { url: singleConnectionDatabaseUrl('DATABASE_URL') } },
});

const scoped = createScopedDatabase(raw.$extends(contentLayer()));

vi.mock('@/lib/db', () => ({
    get prisma() {
        return scoped;
    },
}));

import '@/lib/server/systems/registry';
import { EXPORT_LOADERS } from '@/lib/server/content/import/export';
import { artifactSetCharacterContext } from '@/systems/artifactsets/server/battle/character-context';
import { artifactSetContext } from '@/systems/artifactsets/server/battle/load-maps';
import {
    findArtifactSetForEdit,
    findArtifactSetInCampaign,
    listArtifactSets,
} from '@/systems/artifactsets/server/content/queries';

const marker = `sets-${randomUUID()}`;

const template = `${marker}-tpl`;

const untouched = `${marker}-untouched`;

const changed = `${marker}-changed`;

const setId = `${marker}-set`;

const ring = `${marker}-ring`;

const cloak = `${marker}-cloak`;

const campaign = (id: string, extra: object = {}) =>
    raw.campaign.create({
        data: {
            id,
            name: id,
            dmUserId: marker,
            inviteCode: randomUUID(),
            ...extra,
        },
    });

const idsOf = (rows: { id: string }[] | undefined) =>
    (rows ?? []).map((r) => r.id).sort();

describe.skipIf(!isLocalDevDatabaseEnv())('members of a template set', () => {
    beforeAll(async () => {
        await raw.user.create({
            data: {
                id: marker,
                email: `${marker}@example.invalid`,
                displayName: marker,
            },
        });
        await campaign(template);

        for (const id of [untouched, changed])
            await campaign(id, { baseSourceId: template, baseVersion: 1 });

        const version = { sourceCampaignId: template, validFrom: 1 };

        await raw.artifactSetBase.create({
            data: { id: setId, name: 'Regalia', ...version },
        });
        await raw.artifactBase.createMany({
            data: [
                { id: ring, name: 'Ring', slot: 'ring', setId, ...version },
                { id: cloak, name: 'Cloak', slot: 'cloak', setId, ...version },
            ],
        });
        await raw.artifact.create({
            data: {
                campaignId: changed,
                sourceId: ring,
                name: 'Changed ring',
                slot: 'ring',
                setId,
            },
        });
        invalidateCampaignLayer();
    });

    afterAll(async () => {
        const campaignId = { startsWith: marker };

        await raw.artifact.deleteMany({ where: { campaignId } });
        await raw.artifactBase.deleteMany({
            where: { sourceCampaignId: template },
        });
        await raw.artifactSetBase.deleteMany({
            where: { sourceCampaignId: template },
        });
        await raw.campaign.deleteMany({ where: { id: campaignId } });
        await raw.user.deleteMany({ where: { id: marker } });
        await raw.$disconnect();
    });

    it.each([
        ['untouched', untouched, ['Cloak', 'Ring']],
        ['with an override', changed, ['Changed ring', 'Cloak']],
    ])('are the rows of the campaign itself: %s', async (_, id, names) => {
        const members = [cloak, ring].sort();

        const [listed] = await listArtifactSets(id);

        const detail = await findArtifactSetInCampaign(id, setId);

        const edit = await findArtifactSetForEdit(id, setId);

        const [exported] = await EXPORT_LOADERS['artifact-sets'](id);

        const { ext } = await artifactSetCharacterContext.load({
            campaignId: id,
            artifacts: [{ setId }],
        } as never);

        expect(listed.artifacts.map((a) => a.name).sort()).toEqual(names);
        expect(idsOf(listed.artifacts)).toEqual(members);
        expect(idsOf(detail?.artifacts)).toEqual(members);
        expect(edit?.artifactIds.toSorted()).toEqual(members);
        expect((exported.artifactIds as string[]).toSorted()).toEqual(members);

        const maps = artifactSetContext.read({ ext } as never);

        expect(maps?.artifactSetsById[setId]?.name).toBe('Regalia');
        expect(maps?.artifactSetMemberIds[setId]?.toSorted()).toEqual(members);
    });
});
