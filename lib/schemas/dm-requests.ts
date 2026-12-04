import { z } from 'zod';

export const dmAnswerSchema = z.object({
    answer: z.string().trim().min(1).max(2000),
});

export type DmAnswerInput = z.infer<typeof dmAnswerSchema>;
