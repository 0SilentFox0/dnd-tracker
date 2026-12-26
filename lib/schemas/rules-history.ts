import { z } from 'zod';

export const RulesRestoreSchema = z.strictObject({
    expected: z.string().min(1).max(64),
});
