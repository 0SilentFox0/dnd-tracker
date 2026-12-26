import { z } from 'zod';

import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import { MAP_LIMITS, START_ZONES_MAX } from '@/lib/constants/battle/map-limits';
import { BATTLE_SETUP_LIMITS } from '@/lib/constants/battle/units';

const side = MAP_LIMITS.tileMaxSide;

const startRect = z.object({
    x: z.number().int().min(0).max(side),
    y: z.number().int().min(0).max(side),
    w: z.number().int().min(1).max(side),
    h: z.number().int().min(1).max(side),
});

export const startZonesSchema = z.object({
    ally: z.array(startRect).max(START_ZONES_MAX),
    enemy: z.array(startRect).max(START_ZONES_MAX),
});

const participantStartsSchema = z
    .array(
        z
            .object({
                x: z.number().int().min(0).max(side),
                y: z.number().int().min(0).max(side),
            })
            .nullable()
    )
    .max(BATTLE_SETUP_LIMITS.quantity);

export const setupParticipantSchema = z
    .object({
        id: z.string(),
        type: z.enum([
            ParticipantSourceType.CHARACTER,
            ParticipantSourceType.UNIT,
        ]),
        side: z.enum([ParticipantSide.ALLY, ParticipantSide.ENEMY]),
        quantity: z
            .number()
            .min(1)
            .max(BATTLE_SETUP_LIMITS.quantity)
            .optional(),
        reserved: z.number().int().min(0).optional(),
        starts: participantStartsSchema.optional(),
    })
    .refine((p) => !p.starts || p.starts.length <= (p.quantity ?? 1), {
        message: 'battleSetup.validation.startsTooMany',
        path: ['starts'],
    });
