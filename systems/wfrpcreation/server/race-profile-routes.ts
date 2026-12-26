import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { errorResponse } from '@/lib/server/systems/kit';
import { PRIVATE_NO_STORE_HEADERS } from '@/lib/server/systems/kit';
import { editBaseSchema } from '@/lib/server/systems/kit/content';
import type { SystemHandler } from '@/lib/server/systems/types';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { SpeciesProfileSchema } from '@/systems/wfrp/rules/public';
import type { SpeciesProfile } from '@/systems/wfrpcreation/rules';
import {
    listRaceProfiles,
    saveRaceProfile,
} from '@/systems/wfrpcreation/server/race-profile';

type SaveInput = {
    query: { raceId: string };
    body: SpeciesProfile & { _base?: Record<string, string> };
};

export const raceProfilesHandler: SystemHandler = {
    access: 'member',
    handle: async ({ campaignId }) =>
        NextResponse.json(
            { profiles: await listRaceProfiles(campaignId) },
            { headers: PRIVATE_NO_STORE_HEADERS }
        ),
};

export const raceProfileSaveHandler: SystemHandler = {
    access: 'dm',
    schema: SpeciesProfileSchema.safeExtend({ _base: editBaseSchema }),
    query: (searchParams) => ({ raceId: searchParams.get('raceId') ?? '' }),
    handle: async ({ campaignId, access, input }) => {
        const { query, body } = input as SaveInput;

        if (!query.raceId) return errorResponse(API_ERRORS.INVALID_QUERY, 400);

        if (!ruleSystemOf(access.campaign.rules).creation)
            return errorResponse(API_ERRORS.SYSTEM_DRAFTS_UNSUPPORTED, 409);

        const { _base, ...profile } = body;

        return NextResponse.json(
            await saveRaceProfile(campaignId, query.raceId, profile, _base)
        );
    },
};
