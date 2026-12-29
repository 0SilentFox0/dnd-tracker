import { z } from 'zod';

import { HUD_BLOCKS, HUD_ZONES } from '@/lib/constants/battle/hud';
import { WORLD_HUD } from '@/lib/constants/campaign/world-hud';
import {
    HUD_FONTS,
    HUD_FRAMES,
    HUD_MARGIN_MAX,
    HUD_PADDING_MAX,
    HUD_SCALES,
    HUD_TEXTS,
} from '@/lib/utils/common/hud-layout';
import type { HudBlockId, HudZone } from '@/types/battle/interface';
import type { WorldBlockId } from '@/types/campaign/world-interface';

const blockIds = Object.keys(HUD_BLOCKS) as [HudBlockId, ...HudBlockId[]];

const worldBlockIds = Object.keys(WORLD_HUD.blocks) as [
    WorldBlockId,
    ...WorldBlockId[],
];

const zones = Object.keys(HUD_ZONES) as [HudZone, ...HudZone[]];

const margin = z.number().int().min(0).max(HUD_MARGIN_MAX);

const styleSchema = z.strictObject({
    frame: z.enum(HUD_FRAMES).optional(),
    bg: z.number().int().min(40).max(100).multipleOf(10).optional(),
    scale: z.literal(HUD_SCALES).optional(),
    font: z.enum(HUD_FONTS).optional(),
    text: z.literal(HUD_TEXTS).optional(),
});

const placeSchema = z.strictObject({
    z: z.enum(zones),
    w: z.number().int().min(1),
    h: z.number().int().min(1),
    m: z.union([margin, z.tuple([margin, margin, margin, margin])]).optional(),
    p: z.number().int().min(0).max(HUD_PADDING_MAX).optional(),
    s: styleSchema.optional(),
    lock: z.literal(true).optional(),
});

const baseVersion = z.number().int().min(0);

/** Shape only; zones, sizes, overlaps and what a block's style may hold are `layoutIssues` */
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
