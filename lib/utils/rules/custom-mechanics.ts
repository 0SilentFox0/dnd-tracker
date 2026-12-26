import { z } from 'zod';

import { AbilitySchema } from '@/lib/utils/abilities/schema/ability';

export const MAX_MECHANICS = 30;

export const CustomMechanicSchema = z.object({
    id: z.string().regex(/^[a-z0-9-]{1,40}$/),
    name: z.string().trim().min(1).max(60),
    description: z.string().max(2000).optional(),
    enabled: z.boolean(),
    appliesTo: z.enum(['all', 'heroes', 'units']),
    ability: AbilitySchema,
});

export type CustomMechanic = z.output<typeof CustomMechanicSchema>;

/** Stub: keeps the valid entries of a stored list; `undefined` when it is not a list */
export function salvageMechanics(_raw: unknown): CustomMechanic[] | undefined {
    return undefined;
}
