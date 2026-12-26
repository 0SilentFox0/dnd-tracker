import { z } from 'zod';

import {
    battleMapSchema,
    createBattleSchema,
    turnTimerSecondsSchema,
} from '@/lib/schemas';
import { startZonesSchema } from '@/lib/schemas/battle/starts';
import { battleAudioCommandSchema } from '@/lib/schemas/campaign/music';

export const patchBattleSchema = z
    .object({
        name: z.string().min(1).optional(),
        description: z.string().nullable().optional(),
        participants: createBattleSchema.shape.participants.optional(),
        map: battleMapSchema.nullable().optional(),
        mapId: z.string().min(1).nullable().optional(),
        startZones: startZonesSchema.nullable().optional(),
        turnTimerSeconds: turnTimerSecondsSchema.nullable().optional(),
    })
    .strict()
    .refine((d) => !(d.map && d.mapId), {
        message: 'battleSetup.validation.mapAndMapId',
        path: ['mapId'],
    });
export const recordSchemas = {
    create: createBattleSchema,
    patch: patchBattleSchema,
    delete: z.object({}).strict(),
    'clear-history': z.object({}).strict(),
    audio: battleAudioCommandSchema,
};
export type RecordOperation = keyof typeof recordSchemas;
