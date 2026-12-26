#!/usr/bin/env tsx
import '@/lib/utils/rules/systems/registry';
import { prisma } from '@/lib/db';
import { demoIds } from '@/lib/server/demo/seed/ids';
import { assertSeedTarget } from '@/scripts/shared/db-target/seed-target';

const PATH = [
    { x: 0.22, y: 0.62 },
    { x: 0.34, y: 0.56 },
    { x: 0.45, y: 0.5 },
    { x: 0.56, y: 0.43 },
];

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

    let markers = 0;

    let reveals = 0;

    for (const { id } of copies) {
        const ids = demoIds(id);

        const mapId = ids.maps.world;

        const markerIds = Object.entries(ids.markers)
            .filter(([key]) => key !== 'village')
            .map(([, markerId]) => markerId);

        const heroIds = Object.values(ids.characters);

        const map = await prisma.worldMap.findUnique({
            where: { id: mapId },
            select: { revealRadius: true },
        });

        if (!map) continue;

        const hidden = await prisma.worldMarker.count({
            where: { id: { in: markerIds }, alwaysVisible: true },
        });

        const existing = await prisma.worldReveal.count({ where: { mapId } });

        markers += hidden;

        if (!existing) reveals += heroIds.length * (PATH.length - 1);

        if (!apply) continue;

        await prisma.worldMarker.updateMany({
            where: { id: { in: markerIds } },
            data: { alwaysVisible: false },
        });

        if (map.revealRadius === 1)
            await prisma.worldMap.update({
                where: { id: mapId },
                data: { revealRadius: 0.07 },
            });

        if (!existing)
            await prisma.worldReveal.createMany({
                data: heroIds.flatMap((characterId) =>
                    PATH.slice(1).map((to, i) => ({
                        mapId,
                        characterId,
                        shape: {
                            t: 's',
                            x1: PATH[i].x,
                            y1: PATH[i].y,
                            x2: to.x,
                            y2: to.y,
                        },
                    }))
                ),
            });
    }

    console.info(
        `${apply ? 'Updated' : 'Would update'} ${markers} markers, ${apply ? 'created' : 'would create'} ${reveals} reveals across ${copies.length} demo copies.`
    );
}

void main().finally(() => prisma.$disconnect());
