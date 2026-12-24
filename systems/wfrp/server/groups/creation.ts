import type { SystemServer } from '@/lib/server/systems/types';
import type { Addon } from '@/lib/utils/rules/systems/compose';
import {
    raceProfileSaveHandler,
    raceProfilesHandler,
} from '@/systems/wfrp/server/race-profile-routes';

export const CREATION_SERVER: Addon<SystemServer> = {
    id: 'creation',
    build: () => ({
        drafts: {
            create: async (request, campaign, access) =>
                (
                    await import('@/systems/wfrp/server/draft/create-wfrp-draft')
                ).createWfrpDraft(request, campaign, access),
            update: async (request, campaignId, characterId, access) =>
                (
                    await import('@/systems/wfrp/server/draft/patch-wfrp-draft')
                ).patchWfrpDraft(request, campaignId, characterId, access),
        },
        routes: {
            campaign: {
                'race-profiles': { GET: raceProfilesHandler },
                'race-profile': { PUT: raceProfileSaveHandler },
            },
        },
    }),
};
