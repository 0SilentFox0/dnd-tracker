#!/usr/bin/env tsx
import { writeFile } from 'node:fs/promises';

import { assertSeedTarget } from '@/scripts/seed/seed-library-lib';

async function main() {
    assertSeedTarget(
        process.env.DATABASE_URL,
        process.argv.includes('--allow-remote')
    );

    const mapId = process.argv[2];

    const out = process.argv[3];

    const { getTerrain } = await import('@/lib/server/terrain/art-service');

    const rec = await getTerrain({ worldMapId: mapId });

    await writeFile(out, JSON.stringify({ sceneVersion: rec.sceneVersion, scene: rec.scene }));
    console.log('scene v' + rec.sceneVersion, rec.scene ? { stamps: rec.scene.stamps.length, masks: rec.scene.masks.length, labels: rec.scene.labels?.length, paths: rec.scene.paths?.length } : null);
    process.exit(0);
}

main();
