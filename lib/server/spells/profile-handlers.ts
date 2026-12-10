import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { bumpContentVersion } from '@/lib/server/campaigns/version';
import { updateSpellProfileSchema } from '@/lib/server/spells/profile-schema';
import {
    readSpellProfile,
    readSpellProfileVersion,
    saveSpellProfile,
} from '@/lib/server/spells/profile-store';
import { ownedSpellProfilePath } from '@/lib/supabase/world-map-storage';
import { errorResponse } from '@/lib/utils/api/api-response';
import { withDM } from '@/lib/utils/api/as-dm';
import { loadOwned } from '@/lib/utils/api/load-owned';
import { parseBody } from '@/lib/utils/api/parse-body';
import { richDocImageSrcs } from '@/lib/utils/scenario/rich-doc-images';
import type { SpellProfileResponse } from '@/types/spell-profile';

const ownedSpell = (campaignId: string, spellId: string) =>
    loadOwned(
        prisma.spell.findFirst({
            where: { id: spellId, campaignId },
            select: { campaignId: true },
        }),
        campaignId
    );

export function getSpellProfileHandler(campaignId: string, spellId: string) {
    return withDM(campaignId, 'read spell profile', async () => {
        const owned = await ownedSpell(campaignId, spellId);

        if (owned instanceof NextResponse) return owned;

        const body: SpellProfileResponse = {
            profile: await readSpellProfile(campaignId, spellId),
            canEdit: true,
        };

        return NextResponse.json(body);
    });
}

export function putSpellProfileHandler(
    req: Request,
    campaignId: string,
    spellId: string
) {
    return withDM(campaignId, 'save spell profile', async ({ campaign }) => {
        const owned = await ownedSpell(campaignId, spellId);

        if (owned instanceof NextResponse) return owned;

        const body = await parseBody(updateSpellProfileSchema, req);

        if (body instanceof NextResponse) return body;

        const { expectedVersion, ...patch } = body;

        const submitted = [
            ...(patch.gallery ?? []),
            ...[patch.lore, patch.facts?.text].flatMap((doc) =>
                doc ? richDocImageSrcs(doc) : []
            ),
        ];

        if (submitted.length) {
            const current = await readSpellProfile(campaignId, spellId);

            const known = new Set([
                ...current.gallery,
                ...richDocImageSrcs(current.lore),
                ...richDocImageSrcs(current.facts.text),
            ]);

            if (
                submitted.some(
                    (url) =>
                        !known.has(url) && !ownedSpellProfilePath(campaignId, url)
                )
            )
                return errorResponse(API_ERRORS.WORLD_IMAGE_FOREIGN, 400);
        }

        const saved = await saveSpellProfile(
            campaignId,
            spellId,
            expectedVersion,
            patch
        );

        if (!saved)
            return errorResponse(API_ERRORS.SPELL_PROFILE_CONFLICT, 409, {
                currentVersion: await readSpellProfileVersion(
                    campaignId,
                    spellId
                ),
            });

        if (campaign.kind === 'template')
            await bumpContentVersion(prisma, campaignId);

        const response: SpellProfileResponse = { profile: saved, canEdit: true };

        return NextResponse.json(response);
    });
}
