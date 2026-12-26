import { z } from 'zod';

import { mapCellSchema } from '@/lib/schemas/battle/battles';

export const sensorMoveSchema = z.object({
    sensorId: z.string().min(1),
    to: mapCellSchema,
    free: z.boolean().optional(),
});
