import type { SystemServer } from '@/lib/server/systems/types';

export const WFRP_ROUTES: NonNullable<SystemServer['routes']> = {
    character: {
        'pending.settle': { POST: { operation: 'pending.settle' } },
    },
};
