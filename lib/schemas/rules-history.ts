import { z } from 'zod';

export const RulesRestoreSchema = z.strictObject({
    expected: z.string().min(1).max(64),
    /** `expected` of the hero table, when the rollback changes the payment */
    conversion: z.string().min(1).max(64).optional(),
});
