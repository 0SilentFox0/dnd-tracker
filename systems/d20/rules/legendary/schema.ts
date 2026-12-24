import { z } from 'zod';

import {
    moduleVocab,
    type ModuleVocabId,
} from '@/lib/utils/rules/systems/vocab';

const LEGENDARY_KINDS = moduleVocab('legendaryKinds').map(
    (k) => k.id
) as ModuleVocabId<'legendaryKinds'>[];

const id = z.string().min(1);

const legendaryOptionSchema = z.discriminatedUnion('kind', [
    z.object({
        kind: z.literal('attack'),
        attackIndex: z.number().int().min(0).max(50),
        targetId: id,
    }),
    z.object({
        kind: z.enum(['ability', ...LEGENDARY_KINDS] as ['ability', ...typeof LEGENDARY_KINDS]),
        abilityKey: id,
        targetIds: z.array(id).max(20).optional(),
    }),
]);

export const legendaryActionSchema = z.object({
    participantId: id,
    option: legendaryOptionSchema,
});

/** The body of `core-action` before the action got its own operation: open tabs and stored assistant proposals send it */
export const legacyLegendaryActionSchema = legendaryActionSchema.extend({
    action: z.literal('legendary'),
});

export type LegendaryActionBody = z.infer<typeof legendaryActionSchema>;

export type LegacyLegendaryActionBody = z.infer<
    typeof legacyLegendaryActionSchema
>;
