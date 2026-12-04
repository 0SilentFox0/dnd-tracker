import { z } from 'zod';

import { StaticEffectSchema } from '@/lib/utils/abilities/schema/effects';

export const SheetEffectEntrySchema = z.object({
    id: z.string().min(1),
    spellId: z.string().min(1),
    name: z.string(),
    casterId: z.string().min(1),
    casterName: z.string(),
    modifiers: z.array(StaticEffectSchema).max(6).optional(),
    expiresAt: z.number().int(),
    concentration: z.literal(true).optional(),
});

export type SheetEffectEntry = z.infer<typeof SheetEffectEntrySchema>;
