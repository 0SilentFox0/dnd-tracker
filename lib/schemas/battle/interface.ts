import { z } from 'zod';

import { HUD_BLOCKS, HUD_PARTS, HUD_ZONES } from '@/lib/constants/battle/hud';
import { WORLD_HUD } from '@/lib/constants/campaign/world-hud';
import {
    copyOf,
    HUD_AVATARS,
    HUD_FONTS,
    HUD_FRAMES,
    HUD_MARGIN_MAX,
    HUD_PADDING_MAX,
    HUD_SCALES,
    HUD_TEXTS,
    type HudKey,
    type HudRegistry,
} from '@/lib/utils/common/hud-layout';
import type { HudBlockId, HudZone } from '@/types/battle/interface';
import type { WorldBlockId } from '@/types/campaign/world-interface';

/** Every block of the screen and the copies it allows */
function keysOf<Id extends string>(blocks: HudRegistry<Id>['blocks']) {
    const ids = Object.keys(blocks) as Id[];

    const copies = ids.filter((id) => blocks[id].copy).map(copyOf);

    return [...ids, ...copies] as [HudKey<Id>, ...HudKey<Id>[]];
}

const blockKeys = keysOf<HudBlockId>(HUD_BLOCKS);

const worldBlockKeys = keysOf<WorldBlockId>(WORLD_HUD.blocks);

const zones = Object.keys(HUD_ZONES) as [HudZone, ...HudZone[]];

const margin = z.number().int().min(0).max(HUD_MARGIN_MAX);

const styleSchema = z.strictObject({
    frame: z.enum(HUD_FRAMES).optional(),
    bg: z.number().int().min(40).max(100).multipleOf(10).optional(),
    scale: z.literal(HUD_SCALES).optional(),
    font: z.enum(HUD_FONTS).optional(),
    text: z.literal(HUD_TEXTS).optional(),
    avatar: z.literal(HUD_AVATARS).optional(),
});

const placeSchema = z.strictObject({
    z: z.enum(zones),
    w: z.number().int().min(1),
    h: z.number().int().min(1),
    m: z.union([margin, z.tuple([margin, margin, margin, margin])]).optional(),
    p: z.number().int().min(0).max(HUD_PADDING_MAX).optional(),
    s: styleSchema.optional(),
    lock: z.literal(true).optional(),
    see: z.enum(['dm', 'player']).optional(),
});

const unique = (ids: string[]) => new Set(ids).size === ids.length;

function partListSchema<P extends string>({
    ids,
    fixed = [],
}: {
    ids: readonly [P, ...P[]];
    fixed?: readonly P[];
}) {
    const list = z.array(z.enum(ids)).max(ids.length).refine(unique);

    return z.strictObject({
        order: list.optional(),
        hidden: list
            .refine(
                (hidden) =>
                    hidden.length < ids.length &&
                    !fixed.some((id) => (hidden as P[]).includes(id))
            )
            .optional(),
    });
}

const partsSchema = z.strictObject({
    dm: partListSchema(HUD_PARTS.dm).optional(),
    menu: partListSchema(HUD_PARTS.menu).optional(),
    palette: partListSchema(HUD_PARTS.palette).optional(),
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
                    .partialRecord(z.enum(blockKeys), placeSchema.nullable())
                    .optional(),
                actions: z.array(z.string().max(32)).max(32).optional(),
                parts: partsSchema.optional(),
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
                        z.enum(worldBlockKeys),
                        placeSchema.nullable()
                    )
                    .optional(),
            })
            .nullable(),
    }),
]);
