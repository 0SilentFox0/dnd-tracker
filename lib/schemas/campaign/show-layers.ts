import { z } from 'zod';

import {
    APPEARS,
    DRAW_SHAPES_MAX,
    EFFECT_KINDS,
    EPHEMERAL_POINTS_MAX,
    INK_COLORS,
    INK_WIDTHS,
    LAYER_NAME_MAX,
    LAYER_TEXT_MAX,
    LIVE_STROKE_POINTS_MAX,
    LIVE_STROKES_MAX,
    OVERLAY_REF_TYPES,
    POLY_POINTS_MAX,
    REVEAL_COVERS,
    SLIDE_LAYERS_BYTES,
    SLIDE_LAYERS_MAX,
    SLIDE_POINTS_MAX,
    STROKE_POINTS_MAX,
} from '@/lib/constants/media/show';
import { isBundledStaticAsset, isHttpUrl } from '@/lib/utils/common/image-url';
import { layerPoints, layersBytes } from '@/lib/utils/show/layers/budget';
import { round4 } from '@/lib/utils/show/layers/simplify';

export const imageUrlSchema = z
    .string()
    .trim()
    .max(2000)
    .refine(
        (v) => isBundledStaticAsset(v) || isHttpUrl(v),
        'show.validation.httpUrl'
    );

const unit = z.number().min(0).max(1).transform(round4);

const coord = z.number().min(-0.5).max(1.5).transform(round4);

const span = z.number().min(0.005).max(2).transform(round4);

const box = z.object({ x: coord, y: coord, w: span, h: span });

const pts = (minPts: number, maxPts: number) =>
    z
        .array(unit)
        .min(minPts * 2)
        .max(maxPts * 2)
        .refine((a) => a.length % 2 === 0, 'show.validation.layerPoints');

const idSchema = z.string().regex(/^[A-Za-z0-9_-]{6,40}$/);

const inkBase = {
    id: idSchema,
    color: z.enum(INK_COLORS),
    width: z.enum(INK_WIDTHS),
};

const shapeSchema = z.union([
    z.object({
        ...inkBase,
        kind: z.literal('stroke'),
        pts: pts(2, STROKE_POINTS_MAX),
    }),
    z.object({
        ...inkBase,
        kind: z.literal('line'),
        pts: z.tuple([unit, unit, unit, unit]),
    }),
    z.object({
        ...inkBase,
        kind: z.literal('arrow'),
        pts: z.tuple([unit, unit, unit, unit]),
    }),
    z.object({ ...inkBase, kind: z.literal('rect'), box }),
    z.object({ ...inkBase, kind: z.literal('ellipse'), box }),
    z.object({
        ...inkBase,
        kind: z.literal('text'),
        at: z.tuple([unit, unit]),
        text: z.string().trim().min(1).max(LAYER_TEXT_MAX),
        size: z.enum(INK_WIDTHS),
    }),
]);

const layerBase = {
    id: idSchema,
    name: z
        .string()
        .trim()
        .max(LAYER_NAME_MAX)
        .optional()
        .transform((v) => v || undefined),
    start: z.enum(['auto', 'manual']),
};

const sourceSchema = z.union([
    z.object({ kind: z.literal('upload'), url: imageUrlSchema }),
    z.object({
        kind: z.literal('content'),
        url: imageUrlSchema,
        ref: z.object({
            type: z.enum(OVERLAY_REF_TYPES),
            id: z.string().min(1).max(64),
        }),
    }),
]);

const zoneSchema = z.union([
    z.object({ shape: z.enum(['rect', 'ellipse']), box }),
    z.object({ shape: z.literal('poly'), pts: pts(3, POLY_POINTS_MAX) }),
]);

const intensity = z.union([z.literal(1), z.literal(2), z.literal(3)]);

export const slideLayerSchema = z.discriminatedUnion('type', [
    z
        .object({
            ...layerBase,
            type: z.literal('drawing'),
            shapes: z.array(shapeSchema).max(DRAW_SHAPES_MAX),
        })
        .refine(
            (l) => new Set(l.shapes.map((s) => s.id)).size === l.shapes.length,
            'show.validation.duplicateLayerId'
        ),
    z.object({
        ...layerBase,
        type: z.literal('image'),
        src: sourceSchema,
        box,
        appear: z.enum(APPEARS),
    }),
    z.object({
        ...layerBase,
        type: z.literal('effect'),
        kind: z.enum(EFFECT_KINDS),
        zone: zoneSchema.optional(),
        intensity,
    }),
    z.object({
        ...layerBase,
        type: z.literal('reveal'),
        zone: zoneSchema,
        cover: z.enum(REVEAL_COVERS),
    }),
]);

export const slideLayersSchema = z
    .array(slideLayerSchema)
    .max(SLIDE_LAYERS_MAX)
    .superRefine((layers, ctx) => {
        if (new Set(layers.map((l) => l.id)).size !== layers.length)
            ctx.addIssue({
                code: 'custom',
                message: 'show.validation.duplicateLayerId',
            });

        if (layerPoints(layers) > SLIDE_POINTS_MAX)
            ctx.addIssue({
                code: 'custom',
                message: 'show.validation.layerPoints',
            });

        if (layersBytes(layers) > SLIDE_LAYERS_BYTES)
            ctx.addIssue({
                code: 'custom',
                message: 'show.validation.layersTooLarge',
            });
    });

const slideRef = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/);

export const liveStrokeSchema = z.object({
    ...inkBase,
    pts: pts(2, LIVE_STROKE_POINTS_MAX),
});

export const storedShowLiveSchema = z.object({
    ink: z.array(liveStrokeSchema).max(LIVE_STROKES_MAX),
    flipped: z.array(idSchema).max(SLIDE_LAYERS_MAX).optional(),
});

export const showEphemeralSchema = z.discriminatedUnion('type', [
    z.object({
        type: z.literal('ink'),
        slideId: slideRef,
        strokeId: idSchema,
        i: z.number().int().min(0).max(10_000),
        mode: z.enum(['laser', 'marker']),
        color: z.enum(INK_COLORS),
        width: z.enum(INK_WIDTHS),
        pts: pts(1, EPHEMERAL_POINTS_MAX),
    }),
    z.object({
        type: z.literal('strike'),
        slideId: slideRef,
        layerId: idSchema,
    }),
]);
