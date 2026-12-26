import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { profileHandlers } from '@/lib/server/profiles/handlers';
import { updateSpellProfileSchema } from '@/lib/server/spells/profile-schema';
import {
    readSpellProfile,
    readSpellProfileVersion,
    saveSpellProfile,
} from '@/lib/server/spells/profile-store';
import { ownedSpellProfilePath } from '@/lib/supabase/storage/world-map-storage';
import { loadOwned } from '@/lib/utils/api/access/load-owned';

export const { get: getSpellProfileHandler, put: putSpellProfileHandler } =
    profileHandlers({
        noun: 'spell',
        schema: updateSpellProfileSchema,
        owned: (campaignId, id) =>
            loadOwned(
                prisma.spell.findFirst({
                    where: { id, campaignId },
                    select: { campaignId: true },
                }),
                campaignId
            ),
        store: {
            read: readSpellProfile,
            readVersion: readSpellProfileVersion,
            save: saveSpellProfile,
        },
        ownedPath: ownedSpellProfilePath,
        conflict: API_ERRORS.SPELL_PROFILE_CONFLICT,
    });
