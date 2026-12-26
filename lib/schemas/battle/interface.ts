import { z } from 'zod';

import { HUD_BLOCKS, HUD_ZONES } from '@/lib/constants/battle/hud';
import type { HudBlockId, HudZone } from '@/types/battle/interface';

const blockIds = Object.keys(HUD_BLOCKS) as [HudBlockId, ...HudBlockId[]];

const zones = Object.keys(HUD_ZONES) as [HudZone, ...HudZone[]];

const placeSchema = z.strictObject({
    z: z.enum(zones),
    w: z.number().int().min(1),
    h: z.number().int().min(1),
});

/** Structure only; zones, sizes and overlaps are `layoutIssues` */
export const uiLayoutSchema = z.strictObject({
    v: z.literal(1),
    battle: z
        .strictObject({
            blocks: z
                .partialRecord(z.enum(blockIds), placeSchema.nullable())
                .optional(),
            actions: z.array(z.string().max(32)).max(32).optional(),
        })
        .optional(),
});

export const uiLayoutBodySchema = z.strictObject({
    baseVersion: z.number().int().min(0),
    layout: uiLayoutSchema.nullable(),
});
