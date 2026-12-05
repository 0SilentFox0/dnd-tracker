import type { SystemServer } from '@/lib/server/systems/types';
import {
    raceProfileSaveHandler,
    raceProfilesHandler,
} from '@/systems/wfrp/server/race-profile-routes';

export const WFRP_ROUTES: NonNullable<SystemServer['routes']> = {
    character: {
        advance: {
            POST: { operation: 'advance' },
            DELETE: { operation: 'advance.undo' },
        },
        career: { POST: { operation: 'career.set' } },
        'career.advance': { POST: { operation: 'career.advance' } },
        'career.revert': { POST: { operation: 'career.revert' } },
        'career.trapping': { POST: { operation: 'career.trapping' } },
        corruption: { POST: { operation: 'corruption.grant' } },
        'corruption.undo': { POST: { operation: 'corruption.undo' } },
        'pending.settle': { POST: { operation: 'pending.settle' } },
        downtime: { PUT: { operation: 'downtime.set' } },
    },
    campaign: {
        'downtime.period': { POST: { operation: 'downtime.period' } },
        'downtime.period-undo': {
            POST: { operation: 'downtime.period.undo' },
        },
        'race-profiles': { GET: raceProfilesHandler },
        'race-profile': { PUT: raceProfileSaveHandler },
    },
};
