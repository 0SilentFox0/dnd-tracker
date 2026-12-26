import { enemyPageKeys, locationPageKeys } from '../keys';

import {
    getEnemyPage,
    getLocationPage,
    saveEnemyPage,
    saveLocationPage,
} from '@/lib/api/world';
import type { LocationSubjectKind } from '@/types/campaign/world-location';

export const LOCATION_SUBJECTS = {
    marker: {
        key: locationPageKeys.detail,
        read: (campaignId: string, id: string) =>
            getLocationPage(campaignId, id),
        write: (...args: Parameters<typeof saveLocationPage>) =>
            saveLocationPage(...args),
    },
    enemy: {
        key: enemyPageKeys.detail,
        read: (campaignId: string, id: string) => getEnemyPage(campaignId, id),
        write: (...args: Parameters<typeof saveEnemyPage>) =>
            saveEnemyPage(...args),
    },
} satisfies Record<LocationSubjectKind, unknown>;
