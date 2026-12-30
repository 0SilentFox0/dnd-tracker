#!/usr/bin/env tsx
import '@/lib/utils/rules/systems/registry';
import { CampaignStatus } from '@/lib/constants/campaign/campaigns';
import { prisma } from '@/lib/db';
import { demoPack } from '@/lib/server/demo/pack';
import { json } from '@/lib/server/demo/seed/lib';
import { assertSeedTarget } from '@/scripts/shared/db-target/seed-target';

async function main() {
    const apply = process.argv.includes('--apply');

    const allowRemote = process.argv.includes('--allow-remote');

    const host = assertSeedTarget(process.env.DATABASE_URL, allowRemote);

    const expectedHost = process.argv
        .find((a) => a.startsWith('--expected-host='))
        ?.slice('--expected-host='.length);

    if (allowRemote && host !== expectedHost)
        throw new Error('Remote run requires an exact --expected-host match.');

    // a copy still being built gets the lore from the seed
    const copies = await prisma.campaign.findMany({
        where: {
            demoOwnerId: { not: null },
            status: CampaignStatus.ACTIVE,
            lore: null,
        },
        select: { id: true },
    });

    const chapters = json(demoPack().lore);

    const { count } = apply
        ? await prisma.campaignLore.createMany({
              data: copies.map(({ id }) => ({ campaignId: id, chapters })),
              skipDuplicates: true,
          })
        : { count: copies.length };

    console.info(
        `${apply ? 'Filled' : 'Would fill'} the lore of ${count} demo copies (written lore is never overwritten).`
    );
}

void main().finally(() => prisma.$disconnect());
