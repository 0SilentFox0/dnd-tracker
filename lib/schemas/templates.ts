import { z } from 'zod';

import { BundleSchema } from '@/lib/server/templates/bundle';
import { TEMPLATE_CONTENT_LOCALES } from '@/lib/utils/templates/manifest';

/** Unpacked size: a full SRD campaign is about 6 MB. */
export const MAX_BUNDLE_BYTES = 16 * 1024 * 1024;

/** The platform refuses a request body above 4.5 MB, so a big bundle travels gzipped. */
export const MAX_IMPORT_WIRE_BYTES = 4 * 1024 * 1024;

export const importCampaignSchema = z.object({
    name: z.string().min(1).max(100),
    bundle: BundleSchema,
});

export const saveAsTemplateSchema = z.object({
    name: z.string().min(1).max(100),
    description: z.string().optional(),
});

export const cloneCampaignSchema = saveAsTemplateSchema.extend({
    contentLocale: z.enum(TEMPLATE_CONTENT_LOCALES).optional(),
});
