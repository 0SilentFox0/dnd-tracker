import { z } from 'zod';

import { BundleSchema } from './bundle';

export const importCampaignSchema = z.object({
    name: z.string().min(1).max(100),
    bundle: BundleSchema,
});
