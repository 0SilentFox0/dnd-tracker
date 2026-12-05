import { z } from 'zod';

import { SheetModifierSchema } from './modifier-schema';

export const SheetEffectEntrySchema = z.object({
    id: z.string().min(1),
    spellId: z.string().min(1),
    name: z.string(),
    casterId: z.string().min(1),
    casterName: z.string(),
    modifiers: z.array(SheetModifierSchema).max(6).optional(),
    expiresAt: z.number().int(),
    concentration: z.literal(true).optional(),
});

export type SheetEffectEntry = z.infer<typeof SheetEffectEntrySchema>;
