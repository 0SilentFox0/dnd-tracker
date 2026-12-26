import { isAbilityKey } from '@/lib/constants/abilities';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { FEAT_TYPES } from '@/systems/d20/constants/choices';
import {
    choiceSpellIds,
    readChoiceList,
    readChoices,
} from '@/systems/d20/rules/choices/definitions/read';
import type { FeatPrerequisite, FeatType } from '@/systems/d20/types/choices';

function prerequisiteOf(raw: unknown): FeatPrerequisite {
    if (!isRecord(raw)) return {};

    const out: FeatPrerequisite = {};

    if (Array.isArray(raw.manualText))
        out.manualText = raw.manualText.filter(
            (t): t is string => typeof t === 'string'
        );

    if (typeof raw.level === 'number') out.level = raw.level;

    if (
        isRecord(raw.scores) &&
        Array.isArray(raw.scores.abilities) &&
        typeof raw.scores.min === 'number'
    ) {
        const abilities = raw.scores.abilities.filter(isAbilityKey);

        if (abilities.length > 0)
            out.scores = { abilities, min: raw.scores.min };
    }

    if (typeof raw.text === 'string' && raw.text.trim()) out.text = raw.text;

    return out;
}

const featType = (raw: string): FeatType =>
    (FEAT_TYPES as readonly string[]).includes(raw)
        ? (raw as FeatType)
        : 'general';

/** Readers of the stored columns of feats and races whose shape is this base's */
export const D20_CONTENT_COLUMNS = {
    choices: readChoices,
    checkedChoices: readChoiceList,
    choiceSpellIds,
    featType,
    prerequisite: prerequisiteOf,
};
