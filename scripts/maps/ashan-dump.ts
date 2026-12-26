#!/usr/bin/env tsx
import { writeFile } from 'node:fs/promises';

import '@/lib/utils/rules/systems/registry';
import { assertSeedTarget } from '@/scripts/shared/db-target/seed-target';

async function main() {
    const args = process.argv.slice(2);

    assertSeedTarget(process.env.DATABASE_URL, args.includes('--allow-remote'));

    const [mapId, out] = args.filter((a) => !a.startsWith('--'));

    if (!mapId || !out)
        throw new Error(
            'usage: ashan-dump.ts <worldMapId> <out.json> [--allow-remote]'
        );

    const { getTerrain } = await import('@/lib/server/terrain/art-service');

    const rec = await getTerrain({ worldMapId: mapId });

    await writeFile(out, JSON.stringify({ sceneVersion: rec.sceneVersion, scene: rec.scene }));
    console.log('scene v' + rec.sceneVersion, rec.scene ? { stamps: rec.scene.stamps.length, masks: rec.scene.masks.length, labels: rec.scene.labels?.length, paths: rec.scene.paths?.length } : null);
    process.exit(0);
}

main();
