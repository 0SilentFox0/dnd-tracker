import {
    SPELL_PROFILE_GALLERY_MAX,
    SPELL_PROFILE_MAX_BYTES,
} from '@/lib/constants/spells/profile';
import { profileSchemas } from '@/lib/server/profiles/profile-schema';

const schemas = profileSchemas({
    galleryMax: SPELL_PROFILE_GALLERY_MAX,
    maxBytes: SPELL_PROFILE_MAX_BYTES,
    imageMessage: 'spells.validation.profileImage',
    tooLargeMessage: 'spells.validation.profileTooLarge',
});

export const spellProfileDocSchema = schemas.doc;
export const spellProfileFactsSchema = schemas.facts;
export const updateSpellProfileSchema = schemas.update;
