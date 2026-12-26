import {
    UNIT_PROFILE_GALLERY_MAX,
    UNIT_PROFILE_MAX_BYTES,
} from '@/lib/constants/content/unit-profile';
import { profileSchemas } from '@/lib/server/profiles/profile-schema';

const schemas = profileSchemas({
    galleryMax: UNIT_PROFILE_GALLERY_MAX,
    maxBytes: UNIT_PROFILE_MAX_BYTES,
    imageMessage: 'units.validation.profileImage',
    tooLargeMessage: 'units.validation.profileTooLarge',
});

export const unitProfileDocSchema = schemas.doc;
export const unitProfileFactsSchema = schemas.facts;
export const updateUnitProfileSchema = schemas.update;
