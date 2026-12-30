import { z } from 'zod';

import {
    CALLOUT_KINDS,
    LEGEND_KINDS,
    MARK_TYPES,
    NODE_TYPES,
    PAGE_KINDS,
    PAGE_STATUSES,
    SCENARIO_MAX_LEGEND,
    SECTION_ICON_KEYS,
} from '@/lib/constants/campaign/scenario';
import { LIST_LIMITS } from '@/lib/constants/list-limits';
import { hexColorSchema } from '@/lib/schemas/common';
import {
    isBundledStaticAsset,
    isHostedOnProjectStorage,
} from '@/lib/utils/common/image-url';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';
import type { RichNode, ScenarioContent } from '@/types/campaign/scenario';

const attrsSchema = boundedRecord(z.unknown(), LIST_LIMITS.keys, 200);

const markSchema = z.object({
    type: z.enum(MARK_TYPES),
    attrs: attrsSchema.optional(),
});

const MEDIA_ID = /^[a-f0-9]{24}$/;

const srcOk = (v: unknown) =>
    v == null ||
    (typeof v === 'string' &&
        (isHostedOnProjectStorage(v) || isBundledStaticAsset(v)));

type ImageAttrs = Record<string, unknown> | undefined;

export const shortImageText = (v: unknown) =>
    v == null || (typeof v === 'string' && v.length <= 300);

const imageAttrsOk = (attrs: ImageAttrs) => {
    const { mediaId, src, alt, caption } = attrs ?? {};

    return (
        typeof mediaId === 'string' &&
        MEDIA_ID.test(mediaId) &&
        srcOk(src) &&
        shortImageText(alt) &&
        shortImageText(caption)
    );
};

/** Unlike scenario images, a profile image has no media id: the src itself is the reference */
export const hostedImageOk = (attrs: Record<string, unknown> | undefined) => {
    const { src, alt, caption } = attrs ?? {};

    return (
        typeof src === 'string' &&
        isHostedOnProjectStorage(src) &&
        shortImageText(alt) &&
        shortImageText(caption)
    );
};

/** A rich-doc schema whose image nodes must pass `imageOk`. */
export function richDocSchemaWith(
    imageOk: (attrs: ImageAttrs) => boolean,
    message: string
) {
    const node: z.ZodType<RichNode> = z.lazy(() =>
        z
            .object({
                type: z.enum(NODE_TYPES),
                attrs: attrsSchema.optional(),
                content: z.array(node).max(LIST_LIMITS.docNodes).optional(),
                marks: z.array(markSchema).max(LIST_LIMITS.parts).optional(),
                text: z.string().optional(),
            })
            .refine((n) => n.type !== 'image' || imageOk(n.attrs), { message })
    );

    return z.object({
        type: z.literal('doc'),
        content: z.array(node).max(LIST_LIMITS.docNodes),
    });
}

const richDocSchema = richDocSchemaWith(
    imageAttrsOk,
    'scenario.validation.image'
);

const idSchema = z.string().min(1).max(40);

const revealSchema = z.discriminatedUnion('mode', [
    z.object({ mode: z.literal('manual') }),
    z.object({
        mode: z.literal('afterSection'),
        pageId: z.string().min(1),
        sectionId: z.string().min(1),
    }),
]);

const markerRefSchema = z.object({ mapId: idSchema, markerId: idSchema });

const rowSchema = z.object({
    id: idSchema,
    story: richDocSchema,
    notes: richDocSchema,
    slide: z
        .object({ deckId: idSchema, slideId: z.string().min(1).max(64) })
        .optional(),
    battleId: idSchema.optional(),
    marker: markerRefSchema.optional(),
});

const sectionSchema = z.object({
    id: idSchema,
    title: z.string().max(200),
    played: z.boolean(),
    // shared by read and save: a key from a newer release (after a rollback) must not break the page
    icon: z.enum(SECTION_ICON_KEYS).optional().catch(undefined),
    trackId: z.string().min(1).max(64).optional(),
    reveal: revealSchema.optional(),
    marker: markerRefSchema.optional(),
    revealedAt: z.string().nullable().optional(),
    rows: z.array(rowSchema).max(200),
});

const coverSchema = z.union([
    z.object({ deckId: idSchema, slideId: z.string().min(1).max(64) }),
    z.object({
        url: z
            .string()
            .max(2000)
            .refine(
                (v) => isHostedOnProjectStorage(v) || isBundledStaticAsset(v),
                {
                    message: 'scenario.validation.image',
                }
            ),
    }),
]);

const unique = (ids: string[]) => new Set(ids).size === ids.length;

export const scenarioContentSchema: z.ZodType<ScenarioContent> = z
    .object({
        cover: coverSchema.optional(),
        legend: z
            .array(
                z.object({
                    kind: z.enum(LEGEND_KINDS),
                    label: z.string().max(80),
                    color: hexColorSchema().optional(),
                })
            )
            .max(SCENARIO_MAX_LEGEND),
        sections: z.array(sectionSchema).max(200),
    })
    .refine(
        (c) =>
            unique(c.sections.map((s) => s.id)) &&
            unique(c.sections.flatMap((s) => s.rows.map((r) => r.id))),
        { message: 'scenario.validation.duplicateIds' }
    );

const optionalText = (max: number) => z.string().trim().max(max).nullish();

export const createScenarioPageSchema = z.object({
    kind: z.enum(PAGE_KINDS),
    title: z.string().trim().min(1).max(200),
    arc: optionalText(120),
    subtitle: optionalText(500),
    characterId: z.string().min(1).nullish(),
});

export const updateScenarioMetaSchema = createScenarioPageSchema
    .partial()
    .extend({
        status: z.enum(PAGE_STATUSES).optional(),
        sortOrder: z.number().int().min(0).max(10_000).optional(),
    });

export const reorderScenarioPagesSchema = z.object({
    ids: z
        .array(idSchema)
        .min(2)
        .max(1000)
        .refine(unique, 'scenario.validation.duplicateIds'),
});

export const saveScenarioContentSchema = z.object({
    expectedVersion: z.number().int().min(0),
    content: scenarioContentSchema,
});

export const scenarioSectionPatchSchema = z
    .object({
        played: z.boolean().optional(),
        revealed: z.boolean().optional(),
    })
    .refine((b) => b.played !== undefined || b.revealed !== undefined, {
        message: 'scenario.validation.emptyChange',
    });

export const restoreScenarioVersionSchema = z.object({
    versionId: z.string().min(1),
});

export const CALLOUT_KIND_SCHEMA = z.enum(CALLOUT_KINDS);
