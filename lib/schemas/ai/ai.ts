import { z } from 'zod';

import { ACQUAINTANCE_LIMITS } from '@/lib/constants/campaign/acquaintances';
import {
    AI_IMAGE_ASPECTS,
    AI_IMAGE_PROMPT_MAX,
    AI_LIMITS,
    AI_PROPOSAL_STATUSES,
    AI_PROVIDERS,
    AI_THREAD_MODES,
    API_TOKEN_SCOPES,
} from '@/lib/constants/platform/ai';
import { urlField } from '@/lib/schemas/common';

const id = z.string().min(1).max(40);

const refField = z.string().regex(/^[a-z0-9_-]{1,32}$/i);

const markdown = z.string().max(20_000);

export const assistantRequestIdSchema = z
    .string()
    .regex(/^[a-zA-Z0-9_-]{1,100}$/);

export const aiProviderSchema = z.enum(AI_PROVIDERS);

export const saveCredentialSchema = z.object({
    apiKey: z.string().trim().min(10).max(500),
    defaultModel: z.string().max(100).nullish(),
});

export const patchCredentialSchema = z.object({
    defaultModel: z.string().max(100).nullable(),
});

export const createThreadSchema = z.object({
    mode: z.enum(AI_THREAD_MODES),
    scenarioPageId: id.nullish(),
    provider: aiProviderSchema,
    model: z.string().max(100).optional(),
});

export const patchThreadSchema = z
    .object({
        title: z
            .string()
            .trim()
            .min(1)
            .max(AI_LIMITS.threadTitleChars)
            .optional(),
        provider: aiProviderSchema.optional(),
        model: z.string().max(100).optional(),
    })
    .refine((b) => Object.keys(b).length > 0, {
        message: 'ai.validation.emptyPatch',
    });

export const aiFocusSchema = z.union([
    z.strictObject({
        kind: z.literal('scenario').optional(),
        pageId: id,
        sectionId: id.optional(),
        rowIds: z.array(id).max(20).optional(),
    }),
    z.strictObject({ kind: z.literal('character'), characterId: id }),
    z.strictObject({ kind: z.literal('battle'), battleId: id }),
    z.strictObject({ kind: z.literal('campaign') }),
]);

export const assistantSessionContextSchema = z.strictObject({
    sourceNoteKeys: z
        .array(z.string().min(1).max(512))
        .max(5)
        .refine((keys) => new Set(keys).size === keys.length),
});
export const assistantContextPreviewSchema = z.strictObject({
    focus: aiFocusSchema.optional(),
    sessionContext: assistantSessionContextSchema.optional(),
});

export const chatRequestSchema = z.strictObject({
    requestId: assistantRequestIdSchema,
    text: z.string().trim().min(1).max(AI_LIMITS.messageChars),
    focus: aiFocusSchema.optional(),
    sessionContext: assistantSessionContextSchema.optional(),
});

export const scenarioAiOpInputSchema = z.discriminatedUnion('op', [
    z
        .object({
            op: z.literal('replaceRow'),
            sectionId: id,
            rowId: id,
            story: markdown.optional(),
            notes: markdown.optional(),
            allowRemoval: z.boolean().optional(),
        })
        .refine((o) => o.story !== undefined || o.notes !== undefined, {
            message: 'ai.validation.replaceRowNeedsContent',
        }),
    z.object({
        op: z.literal('insertRow'),
        sectionId: id,
        afterRowId: id.optional(),
        story: markdown,
        notes: markdown.optional(),
    }),
    z.object({
        op: z.literal('addSection'),
        afterSectionId: id.optional(),
        title: z.string().trim().min(1).max(200),
        rows: z
            .array(z.object({ story: markdown, notes: markdown.optional() }))
            .min(1)
            .max(30),
    }),
    z.object({
        op: z.literal('renameSection'),
        sectionId: id,
        title: z.string().trim().min(1).max(200),
    }),
    z.object({
        op: z.literal('createAcquaintance'),
        ref: refField,
        name: z.string().trim().min(1).max(ACQUAINTANCE_LIMITS.name),
        description: z.string().max(ACQUAINTANCE_LIMITS.description).optional(),
    }),
    z.object({
        op: z.literal('linkMentions'),
        acquaintance: z.union([
            z.strictObject({ ref: refField }),
            z.strictObject({ id }),
        ]),
        forms: z.array(z.string().trim().min(1).max(80)).min(1).max(40),
        sectionId: id.optional(),
        rowIds: z.array(id).min(1).max(100).optional(),
        fields: z
            .array(z.enum(['story', 'notes']))
            .min(1)
            .max(2)
            .optional(),
    }),
]);

export const proposeScenarioEditSchema = z.object({
    pageId: id,
    summary: z.string().trim().min(1).max(300),
    ops: z.array(scenarioAiOpInputSchema).min(1).max(30),
});

export const aiSettingsSchema = z.object({
    instructions: z.string().max(AI_LIMITS.instructionsChars),
});

export const createApiTokenSchema = z.object({
    name: z.string().trim().min(1).max(60),
    scopes: z
        .array(z.enum(API_TOKEN_SCOPES))
        .min(1)
        .max(API_TOKEN_SCOPES.length)
        .transform((s) => [...new Set(s)]),
    expiresAt: z
        .string()
        .datetime()
        .refine((v) => new Date(v).getTime() > Date.now())
        .nullish(),
});

export const generateSlideImageSchema = z.object({
    prompt: z.string().trim().min(1).max(AI_IMAGE_PROMPT_MAX),
    provider: aiProviderSchema,
    model: z.string().max(100),
    aspect: z.enum(AI_IMAGE_ASPECTS),
    useCampaignStyle: z.boolean(),
});

export const discardGeneratedImageSchema = z.object({ url: urlField(2048) });

export const listProposalsQuerySchema = z.object({
    pageId: z.string().min(1).max(40).optional(),
    status: z.enum(AI_PROPOSAL_STATUSES).optional(),
    summary: z.literal('1').optional(),
    workspace: z.literal('true').optional(),
});
