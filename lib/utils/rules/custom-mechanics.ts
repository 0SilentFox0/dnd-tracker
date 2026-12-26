import { z } from 'zod';

import { isForbiddenInMechanic } from './mechanic-fields';

import { AbilitySchema } from '@/lib/utils/abilities/schema/ability';

export const MAX_MECHANICS = 30;

export const CustomMechanicSchema = z
    .object({
        id: z.string().regex(/^[a-z0-9-]{1,40}$/),
        name: z.string().trim().min(1).max(60),
        description: z.string().max(2000).optional(),
        enabled: z.boolean(),
        appliesTo: z.enum(['all', 'heroes', 'units']),
        ability: AbilitySchema,
    })
    .superRefine((m, ctx) => {
        if (isForbiddenInMechanic(m.ability))
            ctx.addIssue({
                code: 'custom',
                path: ['ability'],
                message: 'rules.validation.mechanicField',
            });
    });

export type CustomMechanic = z.output<typeof CustomMechanicSchema>;

/** Keeps the valid entries of a stored list, the first of each id; `undefined` when it is not a list */
export function salvageMechanics(raw: unknown): CustomMechanic[] | undefined {
    if (!Array.isArray(raw)) return undefined;

    const byId = new Map<string, CustomMechanic>();

    for (const entry of raw) {
        const parsed = CustomMechanicSchema.safeParse(entry);

        if (parsed.success && !byId.has(parsed.data.id))
            byId.set(parsed.data.id, parsed.data);
    }

    return [...byId.values()].slice(0, MAX_MECHANICS);
}
