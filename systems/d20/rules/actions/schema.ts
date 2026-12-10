import { z } from 'zod';

const id = z.string().min(1);

export const coreActionSchema = z.discriminatedUnion('action', [
    z.object({
        action: z.enum([
            'dash',
            'disengage',
            'dodge',
            'hide',
            'ready',
            'standUp',
            'escape',
            'saveAgain',
            'study',
        ]),
        participantId: id,
    }),
    z.object({
        action: z.enum(['help', 'grapple', 'freeAlly']),
        participantId: id,
        targetId: id,
    }),
    z.object({
        action: z.enum(['breakFree', 'stanch']),
        participantId: id,
        targetId: id.optional(),
    }),
    z.object({
        action: z.literal('shove'),
        participantId: id,
        targetId: id,
        mode: z.enum(['prone', 'push']),
    }),
    z.object({
        action: z.literal('readiedAttack'),
        participantId: id,
        targetId: id,
    }),
]);

export type CoreActionBody = z.infer<typeof coreActionSchema>;
