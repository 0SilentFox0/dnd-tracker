#!/usr/bin/env tsx
import { assertSeedTarget } from '../shared/seed-target';

import '@/lib/utils/rules/systems/registry';
import { scopedId } from '@/data/example-demo-content';
import {
    DEMO_LOCATION_KEYS,
    DEMO_LOCATION_PAGES,
} from '@/data/example-demo-locations';
import { prisma } from '@/lib/db';

const MARKER_SUFFIX = {
    village: 'demo-marker-village',
    grove: 'demo-marker-grove',
    vault: 'demo-marker-vault',
    crossing: 'demo-marker-crossing',
    tower: 'demo-marker-tower',
} as const;

async function main() {
    const apply = process.argv.includes('--apply');

    const allowRemote = process.argv.includes('--allow-remote');

    const host = assertSeedTarget(process.env.DATABASE_URL, allowRemote);

    const expectedHost = process.argv
        .find((a) => a.startsWith('--expected-host='))
        ?.slice('--expected-host='.length);

    if (allowRemote && host !== expectedHost)
        throw new Error('Remote run requires an exact --expected-host match.');

    const copies = await prisma.campaign.findMany({
        where: { demoOwnerId: { not: null } },
        select: { id: true },
    });

    let created = 0;

    for (const { id } of copies) {
        for (const key of DEMO_LOCATION_KEYS) {
            const markerId = scopedId(id, MARKER_SUFFIX[key]);

            const marker = await prisma.worldMarker.findUnique({
                where: { id: markerId },
                select: {
                    id: true,
                    locationPage: { select: { id: true } },
                },
            });

            if (!marker || marker.locationPage) continue;

            const { bannerUrl, kind, lore, facts } = DEMO_LOCATION_PAGES[key];

            created += 1;

            if (apply)
                await prisma.worldLocationPage.create({
                    data: {
                        markerId,
                        bannerUrl,
                        kind,
                        lore: lore as never,
                        facts: facts as never,
                    },
                });
        }
    }

    console.info(
        `${apply ? 'Created' : 'Would create'} ${created} pages across ${copies.length} demo copies (existing pages are never overwritten).`
    );
}

void main().finally(() => prisma.$disconnect());
