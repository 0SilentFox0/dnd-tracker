import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { prisma } from '@/lib/db';
import { withContentEffects } from '@/lib/server/assistant/actions/content/effects';
import type { ActionExecutionContext } from '@/lib/server/assistant/types';
import { updateCampaignRules } from '@/lib/server/campaigns/rules/rules';
import { prismaImportRepository } from '@/lib/server/compendium-import/repository';
import { withCampaignContentWrite } from '@/lib/server/content/write';
import { writeCampaign } from '@/lib/server/templates/sync/apply/write';
import type { SyncContext, SyncItem } from '@/lib/server/templates/sync/types';
import { isLocalDevDatabaseEnv } from '@/lib/server/test-support/local-db';
import { sessionDmActor, tokenActorOf } from '@/lib/utils/api/access/actor';

const marker = `rules-sources-${randomUUID()}`;

const dm = `${marker}-dm`;

let campaignId = '';

const actor = () => sessionDmActor(campaignId, dm);

const token = () =>
    tokenActorOf({ campaignId, userId: dm, scopes: ['content:write'] });

const patch = { criticals: { critOn: 19 } };

const lastVersion = () =>
    prisma.campaignRulesVersion.findFirst({
        where: { campaignId },
        orderBy: { number: 'desc' },
        select: { source: true, authorId: true },
    });

const sync = async (items: Pick<SyncItem, 'scope' | 'key'>[]) => {
    const { rules } = await prisma.campaign.findUniqueOrThrow({
        where: { id: campaignId },
        select: { rules: true },
    });

    const ctx = {
        campaignId,
        target: { rules, credits: null },
        sourceBundle: {
            rules: { system: { key: 'dnd5e' }, criticals: { critOn: 18 } },
            settings: {},
            credits: 'source',
        },
    } as unknown as SyncContext;

    await withCampaignContentWrite(campaignId, (tx) =>
        writeCampaign(tx, ctx, items as SyncItem[], dm)
    );
};

describe.skipIf(!isLocalDevDatabaseEnv())('sources of rules versions', () => {
    beforeAll(async () => {
        await prisma.user.create({
            data: {
                id: dm,
                email: `${dm}@example.invalid`,
                displayName: marker,
            },
        });
    });

    beforeEach(async () => {
        await prisma.campaign.deleteMany({ where: { name: marker } });
        campaignId = (
            await prisma.campaign.create({
                data: {
                    name: marker,
                    dmUserId: dm,
                    inviteCode: randomUUID(),
                    rules: { system: { key: 'dnd5e' } },
                },
            })
        ).id;
    });

    afterAll(async () => {
        await prisma.campaign.deleteMany({ where: { name: marker } });
        await prisma.user.deleteMany({ where: { id: dm } });
    });

    it('the form leaves dm', async () => {
        await updateCampaignRules(actor(), patch);

        expect(await lastVersion()).toEqual({ source: 'dm', authorId: dm });
    });

    it('a request with a token leaves api', async () => {
        await updateCampaignRules(token(), patch);

        expect(await lastVersion()).toEqual({ source: 'api', authorId: dm });
    });

    it('a confirmed action of the assistant leaves assistant', async () => {
        const ctx = {
            caller: { actor: token() },
            intentId: 'i1',
            afterCommit: () => undefined,
        } as unknown as ActionExecutionContext;

        await withCampaignContentWrite(campaignId, () =>
            withContentEffects(ctx, [], () =>
                updateCampaignRules(token(), patch)
            )
        );

        expect(await lastVersion()).toEqual({
            source: 'assistant',
            authorId: dm,
        });
    });

    it('an update from the template leaves template', async () => {
        await sync([{ scope: 'rules', key: 'criticals' }]);

        expect(await lastVersion()).toEqual({
            source: 'template',
            authorId: dm,
        });
    });

    it('an update without a rule leaves no version', async () => {
        await sync([]);

        expect(await lastVersion()).toBeNull();
    });

    it('the compendium import leaves import', async () => {
        await prismaImportRepository.applyRules?.(actor(), patch);

        expect(await lastVersion()).toEqual({ source: 'import', authorId: dm });
    });
});
