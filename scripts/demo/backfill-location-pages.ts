#!/usr/bin/env tsx
import '@/lib/utils/rules/systems/registry';
import { prisma } from '@/lib/db';
import { demoPack } from '@/lib/server/demo/pack';
import { demoIds } from '@/lib/server/demo/seed/ids';
import { json } from '@/lib/server/demo/seed/lib';
import { demoIdOf, resolveTokens } from '@/lib/server/demo/seed/tokens';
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

    const copies = await prisma.campaign.findMany({
        where: { demoOwnerId: { not: null } },
        select: { id: true },
    });

    let created = 0;

    for (const { id } of copies) {
        const ids = demoIds(id);

        const locations = resolveTokens(demoPack().world.locations, {
            demo: (path) => demoIdOf(ids, path),
            srd: (table, name) => {
                throw new Error(`Unexpected ${table} row “${name}”.`);
            },
        });

        for (const { markerId, bannerUrl, kind, lore, facts } of locations) {
            const marker = await prisma.worldMarker.findUnique({
                where: { id: markerId },
                select: {
                    id: true,
                    locationPage: { select: { id: true } },
                },
            });

            if (!marker || marker.locationPage) continue;

            created += 1;

            if (apply)
                await prisma.worldLocationPage.create({
                    data: {
                        markerId,
                        bannerUrl,
                        kind,
                        lore: json(lore),
                        facts: json(facts),
                    },
                });
        }
    }

    console.info(
        `${apply ? 'Created' : 'Would create'} ${created} pages across ${copies.length} demo copies (existing pages are never overwritten).`
    );
}

void main().finally(() => prisma.$disconnect());
