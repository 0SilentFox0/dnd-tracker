import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { bumpContentVersion } from '@/lib/server/campaigns/version';
import { updateUnitProfileSchema } from '@/lib/server/units/profile-schema';
import {
    readUnitProfile,
    readUnitProfileVersion,
    saveUnitProfile,
} from '@/lib/server/units/profile-store';
import { ownedUnitProfilePath } from '@/lib/supabase/world-map-storage';
import { errorResponse } from '@/lib/utils/api/api-response';
import { withAccess, withDM } from '@/lib/utils/api/as-dm';
import { loadOwned } from '@/lib/utils/api/load-owned';
import { parseBody } from '@/lib/utils/api/parse-body';
import { richDocImageSrcs } from '@/lib/utils/scenario/rich-doc-images';
import { stripSecrets } from '@/lib/utils/world/strip-secrets';
import type { UnitProfileResponse } from '@/types/unit-profile';

const ownedUnit = (campaignId: string, unitId: string) =>
    loadOwned(
        prisma.unit.findFirst({
            where: { id: unitId, campaignId },
            select: { campaignId: true },
        }),
        campaignId
    );

export function getUnitProfileHandler(campaignId: string, unitId: string) {
    return withAccess(campaignId, 'read unit profile', async ({ isDM }) => {
        const owned = await ownedUnit(campaignId, unitId);

        if (owned instanceof NextResponse) return owned;

        const profile = await readUnitProfile(campaignId, unitId);

        const body: UnitProfileResponse = isDM
            ? { profile, canEdit: true }
            : {
                  profile: {
                      ...profile,
                      lore: stripSecrets(profile.lore),
                      facts: {
                          ...profile.facts,
                          text: stripSecrets(profile.facts.text),
                      },
                  },
                  canEdit: false,
              };

        return NextResponse.json(body);
    });
}

export function putUnitProfileHandler(
    req: Request,
    campaignId: string,
    unitId: string
) {
    return withDM(campaignId, 'save unit profile', async ({ campaign }) => {
        const owned = await ownedUnit(campaignId, unitId);

        if (owned instanceof NextResponse) return owned;

        const body = await parseBody(updateUnitProfileSchema, req);

        if (body instanceof NextResponse) return body;

        const { expectedVersion, ...patch } = body;

        const submitted = [
            ...(patch.gallery ?? []),
            ...[patch.lore, patch.facts?.text].flatMap((doc) =>
                doc ? richDocImageSrcs(doc) : []
            ),
        ];

        if (submitted.length) {
            const current = await readUnitProfile(campaignId, unitId);

            const known = new Set([
                ...current.gallery,
                ...richDocImageSrcs(current.lore),
                ...richDocImageSrcs(current.facts.text),
            ]);

            if (
                submitted.some(
                    (url) =>
                        !known.has(url) && !ownedUnitProfilePath(campaignId, url)
                )
            )
                return errorResponse(API_ERRORS.WORLD_IMAGE_FOREIGN, 400);
        }

        const saved = await saveUnitProfile(
            campaignId,
            unitId,
            expectedVersion,
            patch
        );

        if (!saved)
            return errorResponse(API_ERRORS.UNIT_PROFILE_CONFLICT, 409, {
                currentVersion: await readUnitProfileVersion(
                    campaignId,
                    unitId
                ),
            });

        if (campaign.kind === 'template')
            await bumpContentVersion(prisma, campaignId);

        const response: UnitProfileResponse = { profile: saved, canEdit: true };

        return NextResponse.json(response);
    });
}
