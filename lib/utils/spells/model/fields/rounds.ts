import { z } from 'zod';

export const EntryRoundsSchema = z.union([
    z.number().int().min(1).max(100),
    z.object({ formula: z.string().max(40) }),
]);
