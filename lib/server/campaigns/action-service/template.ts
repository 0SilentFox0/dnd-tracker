import { assertNotDemoCopy } from '../demo-guard';
import { need } from './shared';

import { invalidateCampaignLists } from '@/lib/cache/campaign-list';
import { CampaignKind, CampaignVisibility } from '@/lib/constants/campaign/campaigns';
import { prisma } from '@/lib/db';
import { saveAsTemplateSchema } from '@/lib/schemas/content/templates';
import { assertFeature, getCampaignPlan } from '@/lib/server/billing/entitlements';
import { createCampaignFromBundle } from '@/lib/server/campaigns/lifecycle/create-campaign';
import { assertCan } from '@/lib/server/content/access';
import { parseInput } from '@/lib/server/content/errors';
import { withCampaignRuntimeWrite } from '@/lib/server/content/write';
import { afterContentCommit } from '@/lib/server/content/write-context';
import {
    prepareCampaignSource,
    type PreparedCampaignSource,
} from '@/lib/server/templates/publish/prepare-source';
import type { Actor } from '@/lib/utils/api/access/actor';

export async function saveCampaignAsTemplate(
    actor: Actor,
    raw: unknown,
    prepared?: PreparedCampaignSource
) {
    assertCan(actor, need(true, true));

    const data = parseInput(saveAsTemplateSchema, raw);

    await assertNotDemoCopy(actor.campaignId);

    assertFeature(await getCampaignPlan(actor.campaignId), 'templatePublish');

    return withCampaignRuntimeWrite(actor.campaignId, async () => {
        const source =
            prepared ??
            (await prepareCampaignSource(prisma, actor.campaignId, {
                userId: actor.userId,
                mode: 'save',
            }));

        const created = await createCampaignFromBundle({
            userId: actor.userId,
            name: data.name,
            description: data.description,
            bundle: source.bundle,
            contentLocale: source.contentLocale,
            kind: CampaignKind.TEMPLATE,
            visibility: CampaignVisibility.PRIVATE,
            createdFromId: source.id,
            sourceVersion: source.contentVersion,
            layer: source.layer,
        });

        afterContentCommit(() => invalidateCampaignLists([actor.userId]));

        return created;
    });
}
