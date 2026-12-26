import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import {
    afterContentCommit,
    assertCampaignRefs,
    ContentError,
    invalidateReference,
    prisma,
    ReferenceKind,
    type RefKindSpec,
    withCampaignContentWrite,
} from '@/lib/server/systems/kit';
import { assertUnchanged } from '@/lib/server/systems/kit/content';
import { jsonContentInput } from '@/lib/utils/common/json';
import { parseProfile, WFRP_ERRORS } from '@/systems/wfrp/rules/public';
import {
    parseSpeciesProfile,
    profileRefIds,
} from '@/systems/wfrp/server/public';
import type { SpeciesProfile } from '@/systems/wfrpcreation/rules';

const CAREER_REF: RefKindSpec = {
    count: (campaignId, ids) =>
        prisma.career.count({ where: { campaignId, id: { in: ids } } }),
    message: WFRP_ERRORS.FOREIGN_CAREER,
};

export type RaceProfileItem = { raceId: string; profile: SpeciesProfile };

export async function listRaceProfiles(
    campaignId: string
): Promise<RaceProfileItem[]> {
    const rows = await prisma.race.findMany({
        where: { campaignId },
        select: { id: true, profile: true },
    });

    return rows.flatMap(({ id, profile }) => {
        const parsed = parseSpeciesProfile(profile);

        return parsed ? [{ raceId: id, profile: parsed }] : [];
    });
}

export async function saveRaceProfile(
    campaignId: string,
    raceId: string,
    profile: SpeciesProfile,
    /** what the editor saw; API callers send none and overwrite */
    base?: Record<string, string>,
    invalidate: typeof invalidateReference = invalidateReference
): Promise<RaceProfileItem> {
    const race = await prisma.race.findFirst({
        where: { id: raceId, campaignId },
        select: { id: true },
    });

    if (!race) throw new ContentError(API_ERRORS.NOT_FOUND, 404);

    const refs = profileRefIds(profile);

    await assertCampaignRefs(
        campaignId,
        { career: refs.careers, feat: refs.feats },
        { career: CAREER_REF }
    );

    await withCampaignContentWrite(campaignId, async () => {
        if (base) {
            const stored = await prisma.race.findFirst({
                where: { id: raceId, campaignId },
                select: { profile: true },
            });

            // compared as the list shows it: an unreadable row reads as the defaults
            assertUnchanged(
                base,
                { profile },
                {
                    profile: parseProfile(
                        parseSpeciesProfile(stored?.profile) ?? undefined
                    ),
                }
            );
        }

        await prisma.race.update({
            where: { id: raceId },
            data: { profile: jsonContentInput(profile) },
        });
        afterContentCommit(() => invalidate(ReferenceKind.RACES, campaignId));
    });

    return { raceId, profile };
}
