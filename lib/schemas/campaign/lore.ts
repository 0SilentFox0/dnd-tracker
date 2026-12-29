import { z } from 'zod';

import {
    LORE_CHAPTERS_MAX,
    LORE_MAX_BYTES,
    LORE_TEMPLATES,
    LORE_TITLE_MAX,
} from '@/lib/constants/campaign/lore';
import { richDocSchemaWith } from '@/lib/schemas/campaign/scenario';
import { hostedImageOk } from '@/lib/server/profiles/profile-schema';

const chapterSchema = z
    .object({
        id: z.string().min(1).max(40),
        template: z.enum(LORE_TEMPLATES).optional(),
        title: z.string().max(LORE_TITLE_MAX),
        doc: richDocSchemaWith(hostedImageOk, 'ruleBook.validation.loreImage'),
    })
    .refine((c) => c.template || c.title.trim(), {
        path: ['title'],
        message: 'ruleBook.validation.loreTitle',
    });

const unique = (values: string[]) => new Set(values).size === values.length;

export const updateCampaignLoreSchema = z.object({
    expectedVersion: z.number().int().min(0),
    chapters: z
        .array(chapterSchema)
        .max(LORE_CHAPTERS_MAX)
        .refine(
            (list) =>
                unique(list.map((c) => c.id)) &&
                unique(list.flatMap((c) => c.template ?? [])),
            { message: 'ruleBook.validation.loreDuplicate' }
        )
        .refine(
            (list) =>
                new TextEncoder().encode(JSON.stringify(list)).length <=
                LORE_MAX_BYTES,
            { message: 'ruleBook.validation.loreTooLarge' }
        ),
});
