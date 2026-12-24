import { json, type SeedCtx, type Tx } from './lib';

import { DEMO_RULES } from '@/lib/server/demo/pack';

export async function seedBattles(tx: Tx, { campaignId, pack }: SeedCtx) {
    await tx.battleScene.createMany({
        data: pack.battles.map(({ heroes, units, map, ...battle }) => ({
            ...battle,
            campaignId,
            status: 'prepared',
            participants: json([
                ...heroes.map((id) => ({
                    id,
                    type: 'character',
                    side: 'ally',
                })),
                ...units.map((unit) => ({ ...unit, type: 'unit' })),
            ]),
            map: json(map),
            rules: json(DEMO_RULES),
        })),
    });
}
