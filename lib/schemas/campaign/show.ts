import { z } from 'zod';

import {
    DECK_BYTES_MAX,
    DECK_TITLE_MAX,
    MAX_SLIDE_BYTES,
    MAX_SLIDES_PER_DECK,
    PUZZLE_MAX_PIECES,
    PUZZLE_MIN_PIECES,
    SLIDE_AUDIENCE_MAX,
    SLIDE_CAPTION_MAX,
    SLIDE_NOTES_MAX,
    SLIDE_TEXT_MAX,
    SLIDE_TITLE_MAX,
    SLIDE_UPLOAD_TYPES,
} from '@/lib/constants/media/show';
import { battleAudioCommandSchema } from '@/lib/schemas/campaign/music';
import {
    imageUrlSchema,
    liveStrokeSchema,
    slideLayerSchema,
    slideLayersSchema,
} from '@/lib/schemas/campaign/show-layers';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { isImageSlide } from '@/lib/utils/show/slide-look';
import type { Slide } from '@/types/media/show';
import type { SlideLayer } from '@/types/media/show-layers';

const optionalText = (max: number) =>
    z
        .string()
        .trim()
        .max(max)
        .optional()
        .transform((v) => v || undefined);

const slideIdSchema = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/);

const puzzleSpecSchema = z.object({
    cut: z.enum(['classic', 'organic', 'straight']),
    count: z.number().int().min(PUZZLE_MIN_PIECES).max(PUZZLE_MAX_PIECES),
    seed: z
        .number()
        .int()
        .min(0)
        .max(2 ** 31),
    imageWidth: z.number().int().min(1).max(8192),
    imageHeight: z.number().int().min(1).max(8192),
});

const slideObject = z.object({
    id: slideIdSchema,
    imageUrl: imageUrlSchema.optional(),
    title: optionalText(SLIDE_TITLE_MAX),
    caption: optionalText(SLIDE_CAPTION_MAX),
    trackId: z.string().min(1).max(64).optional(),
    text: z.string().trim().min(1).max(SLIDE_TEXT_MAX).optional(),
    kind: z.enum(['puzzle', 'text']).optional(),
    puzzle: puzzleSpecSchema.optional(),
    audience: z
        .array(z.string().min(1).max(64))
        .min(1)
        .max(SLIDE_AUDIENCE_MAX)
        .refine((ids) => new Set(ids).size === ids.length)
        .optional(),
    notes: optionalText(SLIDE_NOTES_MAX),
    hidden: z.literal(true).optional(),
    fit: z.literal('cover').optional(),
    focus: z
        .object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) })
        .optional(),
    kenBurns: z.enum(['in', 'out', 'left', 'right']).optional(),
    captionStyle: z
        .object({
            pos: z.enum(['top', 'center']).optional(),
            align: z.enum(['start', 'end']).optional(),
            scrim: z.literal(false).optional(),
        })
        .optional(),
});

type RuledSlide = Pick<
    Slide,
    | 'kind'
    | 'puzzle'
    | 'text'
    | 'imageUrl'
    | 'audience'
    | 'fit'
    | 'focus'
    | 'kenBurns'
    | 'layers'
>;

const withSlideRules = <S extends z.ZodType<RuledSlide>>(schema: S) =>
    schema
        .refine(
            (s) => (s.kind === 'puzzle') === (s.puzzle !== undefined),
            'show.validation.puzzleParams'
        )
        .refine(
            (s) => (s.kind === 'text') === (s.text !== undefined),
            'show.validation.textParams'
        )
        .refine(
            (s) => (s.kind === 'text') !== (s.imageUrl !== undefined),
            'show.validation.imageRequired'
        )
        .refine(
            (s) => !(s.kind === 'puzzle' && s.audience),
            'show.validation.puzzleAudience'
        )
        .refine(
            (s) =>
                !s.kind ||
                (s.fit === undefined &&
                    s.focus === undefined &&
                    s.kenBurns === undefined &&
                    s.layers === undefined),
            'show.validation.imageOnly'
        );

const slideSchema = withSlideRules(
    slideObject.extend({ layers: slideLayersSchema.optional() })
);

const slideBaseSchema = withSlideRules(slideObject);

export const slidesSchema = z
    .array(slideSchema)
    .max(MAX_SLIDES_PER_DECK)
    .refine(
        (slides) => new Set(slides.map((s) => s.id)).size === slides.length,
        'show.validation.duplicateSlideId'
    )
    .refine(
        (slides) => JSON.stringify(slides).length <= DECK_BYTES_MAX,
        'show.validation.deckTooLarge'
    );

export const copySlidesSchema = z.object({
    fromDeckId: z.string().min(1).max(64),
    slideIds: z.array(slideIdSchema).min(1).max(MAX_SLIDES_PER_DECK),
});

const deckTitleSchema = z.string().trim().min(1).max(DECK_TITLE_MAX);

export const createDeckSchema = z.object({ title: deckTitleSchema });

export const saveDeckSchema = z.object({
    title: deckTitleSchema,
    slides: slidesSchema,
    expectedUpdatedAt: z.string().datetime(),
});

export const slideUploadRequestSchema = z.object({
    size: z.number().int().positive().max(MAX_SLIDE_BYTES),
    contentType: z.enum(SLIDE_UPLOAD_TYPES),
});

export const showCommandSchema = z.discriminatedUnion('action', [
    z.object({
        action: z.literal('open'),
        deckId: z.string().min(1).max(64),
        slideId: slideIdSchema.optional(),
    }),
    z.object({ action: z.literal('next') }),
    z.object({ action: z.literal('prev') }),
    z.object({ action: z.literal('end') }),
    z.object({ action: z.literal('audio'), command: battleAudioCommandSchema }),
    z.object({
        action: z.literal('battle'),
        battleId: z.string().min(1).max(64),
    }),
    z.object({ action: z.literal('curtain'), on: z.boolean().optional() }),
    z.object({
        action: z.literal('world'),
        mapId: z.string().min(1).max(64),
        focusMarkerId: z.string().min(1).max(64).optional(),
    }),
    z.object({ action: z.literal('worldOff') }),
    z.object({
        action: z.literal('setCover'),
        deckId: z.string().min(1).max(64),
        slideId: slideIdSchema,
    }),
    z.object({ action: z.literal('clearCover') }),
]);

const showLiveCommandSchema = z.discriminatedUnion('action', [
    z.object({
        action: z.literal('layer'),
        layerId: z.string().min(1).max(64),
        on: z.boolean(),
    }),
    z.object({
        action: z.literal('ink'),
        slideId: slideIdSchema,
        stroke: liveStrokeSchema,
    }),
    z.object({ action: z.literal('inkClear') }),
]);

export const showRouteCommandSchema = z.discriminatedUnion('action', [
    ...showCommandSchema.options,
    ...showLiveCommandSchema.options,
]);

export const deckSceneSchema = z.object({
    scenarioPageId: z.string().min(1).max(64).nullable(),
});

/** Field by field: an unreadable optional one is left out, not the slide with it */
function readSlideBase(raw: Record<string, unknown>) {
    const parsed = slideBaseSchema.safeParse(raw);

    if (parsed.success) return parsed.data;

    const rest = { ...raw };

    for (const [key, value] of Object.entries(raw)) {
        const field = (slideObject.shape as Record<string, z.ZodType>)[key];

        if (field && key !== 'id' && !field.safeParse(value).success)
            delete rest[key];
    }

    if (!rest.puzzle && rest.kind === 'puzzle') delete rest.kind;

    return slideBaseSchema.safeParse(rest).data ?? null;
}

function readSlide(raw: unknown): Slide[] {
    if (!isRecord(raw)) return [];

    const { layers, ...rest } = raw;

    const base = readSlideBase(rest);

    if (!base) return [];

    if (!Array.isArray(layers) || !isImageSlide(base)) return [base];

    const kept: SlideLayer[] = [];

    for (const item of layers) {
        const r = slideLayerSchema.safeParse(item);

        if (r.success && slideLayersSchema.safeParse([...kept, r.data]).success)
            kept.push(r.data);
        else
            console.warn(
                'show: dropped invalid layer',
                isRecord(item) ? item.id : undefined
            );
    }

    return [kept.length ? { ...base, layers: kept } : base];
}

/** No check of the list as a whole: a deck read as empty is saved over; the save refuses what is wrong */
export function readSlides(json: unknown): Slide[] {
    return Array.isArray(json) ? json.flatMap(readSlide) : [];
}

const storedSlideSchema = z.custom<Slide>(isRecord, 'show.validation.slide');

export const storedShowBattleSchema = z.object({
    id: z.string(),
    name: z.string(),
});

export const storedShowWorldSchema = z.object({
    mapId: z.string(),
    focusMarkerId: z.string().optional(),
});

export const storedShowCoverSchema = z.object({
    deckId: z.string(),
    slide: storedSlideSchema,
});

export const storedSlideTrailSchema = z.array(
    z.object({ slide: storedSlideSchema })
);
