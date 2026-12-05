#!/usr/bin/env tsx
import { assertSeedTarget } from './seed-library-lib';

import '@/lib/server/systems/registry';
import '@/lib/utils/rules/systems/registry';
import { DEMO_CAMPAIGN } from '@/data/example-demo-content';
import { CampaignKind } from '@/lib/constants/campaigns';
import { prisma } from '@/lib/db';
import { buildDemoCampaign } from '@/lib/server/demo/seed/build';

const LEGACY_DEMO_CAMPAIGN_ID = 'example-demo-5e';

async function seed(userId: string) {
    const otherDemoCampaigns = await prisma.campaign.count({
        where: { kind: CampaignKind.DEMO, id: { not: LEGACY_DEMO_CAMPAIGN_ID } },
    });

    if (otherDemoCampaigns > 0) {
        throw new Error(
            `Found ${otherDemoCampaigns} other Demo campaign(s); refusing to delete customer data.`
        );
    }

    const fields = {
        dmUserId: userId,
        ...DEMO_CAMPAIGN,
        kind: CampaignKind.DEMO,
        visibility: 'official',
        status: 'active',
        locale: 'en',
    };

    const campaign = await prisma.campaign.upsert({
        where: { id: LEGACY_DEMO_CAMPAIGN_ID },
        create: {
            id: LEGACY_DEMO_CAMPAIGN_ID,
            inviteCode: 'EXAMPLE-DEMO-5E',
            ...fields,
        },
        update: fields,
    });

    await buildDemoCampaign({ campaignId: campaign.id, userId });
    console.info(`Seeded one shared Demo campaign: ${campaign.id}`);
}

async function main() {
    const userId = process.argv[2];

    const allowRemote = process.argv.includes('--allow-remote');

    const expectedHost = process.argv
        .find((arg) => arg.startsWith('--expected-host='))
        ?.slice('--expected-host='.length);

    if (!userId)
        throw new Error(
            'Usage: pnpm seed:example-demo <existing-user-id> [--allow-remote --expected-host=<production-db-host>]'
        );

    const host = assertSeedTarget(process.env.DATABASE_URL, allowRemote);

    if (
        allowRemote &&
        (process.env.VERCEL_ENV !== 'production' ||
            !expectedHost ||
            host !== expectedHost)
    ) {
        throw new Error(
            'Remote seeding requires Vercel production environment and an exact --expected-host match.'
        );
    }

    if (
        !(await prisma.user.findUnique({
            where: { id: userId },
            select: { id: true },
        }))
    )
        throw new Error(`User ${userId} does not exist`);

    console.info(`${allowRemote ? 'Production' : 'Local'} database: ${host}`);
    await seed(userId);
}

main()
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
