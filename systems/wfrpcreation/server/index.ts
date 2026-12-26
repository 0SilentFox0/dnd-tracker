import type { SystemServer } from '@/lib/server/systems/types';
import { defineAddon } from '@/lib/utils/rules/systems/composition/compose';
import {
    raceProfileSaveHandler,
    raceProfilesHandler,
} from '@/systems/wfrpcreation/server/race-profile-routes';

export const WFRPCREATION_MODULE_SERVER = defineAddon<SystemServer>(() => ({
    drafts: {
        create: async (request, campaign, access) =>
            (
                await import(
                    '@/systems/wfrpcreation/server/draft/create-wfrp-draft'
                )
            ).createWfrpDraft(request, campaign, access),
        update: async (request, campaignId, characterId, access) =>
            (
                await import(
                    '@/systems/wfrpcreation/server/draft/patch-wfrp-draft'
                )
            ).patchWfrpDraft(request, campaignId, characterId, access),
    },
    routes: {
        campaign: {
            'race-profiles': { GET: raceProfilesHandler },
            'race-profile': { PUT: raceProfileSaveHandler },
        },
    },
}));
