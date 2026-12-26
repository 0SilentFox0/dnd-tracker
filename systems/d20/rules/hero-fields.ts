import { z } from 'zod';

import { PicksSchema } from '@/lib/utils/common/records/picks-schema';
import { FEAT_TYPES } from '@/systems/d20/constants/choices';
import {
    BackgroundSelectionFields,
    CharacterFeatsSchema,
    ChoiceSchema,
    FeatChoicesSchema,
    FeatPrerequisiteSchema,
    RaceChoicesSchema,
    SpellGrantPolicySchema,
} from '@/systems/d20/rules/choices/definitions/schema';
import { CharacterClassesSchema } from '@/systems/d20/rules/classes/entries-schema';

/** The fields this base gives the static core schemas of heroes, races and feats */
export const D20_HERO_SCHEMAS = {
    classes: CharacterClassesSchema,
    background: BackgroundSelectionFields,
    raceChoicePicks: PicksSchema,
    feats: CharacterFeatsSchema,
    raceChoices: RaceChoicesSchema,
    featType: z.enum(FEAT_TYPES),
    featPrerequisite: FeatPrerequisiteSchema,
    featChoices: FeatChoicesSchema,
    choice: ChoiceSchema,
    spellGrantPolicy: SpellGrantPolicySchema,
};
