import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { profileHandlers } from '@/lib/server/profiles/handlers';
import { updateUnitProfileSchema } from '@/lib/server/units/profile-schema';
import {
    readUnitProfile,
    readUnitProfileVersion,
    saveUnitProfile,
} from '@/lib/server/units/profile-store';
import { ownedUnitProfilePath } from '@/lib/supabase/storage/world-map-storage';
import { loadOwned } from '@/lib/utils/api/access/load-owned';
import { stripSecrets } from '@/lib/utils/world/visibility/strip-secrets';

export const { get: getUnitProfileHandler, put: putUnitProfileHandler } =
    profileHandlers({
        noun: 'unit',
        schema: updateUnitProfileSchema,
        owned: (campaignId, id) =>
            loadOwned(
                prisma.unit.findFirst({
                    where: { id, campaignId },
                    select: { campaignId: true },
                }),
                campaignId
            ),
        store: {
            read: readUnitProfile,
            readVersion: readUnitProfileVersion,
            save: saveUnitProfile,
        },
        ownedPath: ownedUnitProfilePath,
        conflict: API_ERRORS.UNIT_PROFILE_CONFLICT,
        forPlayer: (profile) => ({
            ...profile,
            lore: stripSecrets(profile.lore),
            facts: {
                ...profile.facts,
                text: stripSecrets(profile.facts.text),
            },
        }),
    });
