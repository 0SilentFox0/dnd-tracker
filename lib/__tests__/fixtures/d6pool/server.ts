import { z } from 'zod';

import type { SystemServer } from '@/lib/server/systems/types';

const characteristics = z.object({ pool: z.number().int().min(1) });

export const D6POOL_SERVER: SystemServer = {
    schemas: { characteristics, unitCharacteristics: characteristics },
};
