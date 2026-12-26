import { z } from 'zod';

import { HUD_BLOCKS, HUD_ZONES } from '@/lib/constants/battle/hud';
import { WORLD_HUD } from '@/lib/constants/campaign/world-hud';
import type { HudBlockId, HudZone } from '@/types/battle/interface';
import type { WorldBlockId } from '@/types/campaign/world-interface';

const blockIds = Object.keys(HUD_BLOCKS) as [HudBlockId, ...HudBlockId[]];

const worldBlockIds = Object.keys(WORLD_HUD.blocks) as [
    WorldBlockId,
    ...WorldBlockId[],
];

const zones = Object.keys(HUD_ZONES) as [HudZone, ...HudZone[]];

const placeSchema = z.strictObject({
    z: z.enum(zones),
    w: z.number().int().min(1),
    h: z.number().int().min(1),
});

const baseVersion = z.number().int().min(0);

/** Structure only; zones, sizes and overlaps are `layoutIssues` */
export const uiLayoutBodySchema = z.discriminatedUnion('screen', [
    z.strictObject({
        screen: z.literal('battle'),
        baseVersion,
        layout: z
            .strictObject({
                blocks: z
                    .partialRecord(z.enum(blockIds), placeSchema.nullable())
                    .optional(),
                actions: z.array(z.string().max(32)).max(32).optional(),
            })
            .nullable(),
    }),
    z.strictObject({
        screen: z.literal('world'),
        baseVersion,
        layout: z
            .strictObject({
                blocks: z
                    .partialRecord(
                        z.enum(worldBlockIds),
                        placeSchema.nullable()
                    )
                    .optional(),
            })
            .nullable(),
    }),
]);
