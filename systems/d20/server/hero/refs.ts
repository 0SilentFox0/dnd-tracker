import { heroClassEntries } from '../../rules/hero/entries';

import 'server-only';
import { loadBackground } from '@/lib/server/backgrounds/load';
import { loadChoiceRefs } from '@/lib/server/characters/choices/load-refs';
import type { SystemHeroServer } from '@/lib/server/systems/types';
import { readChoiceList } from '@/lib/utils/abilities/read';
import { loadClassesById } from '@/lib/utils/battle/participant/load-classes';
import { loadFeatsById } from '@/lib/utils/battle/participant/load-feats';
import { choicesStateOf } from '@/lib/utils/characters/choices/picks';
import { selectionNeedsFeats } from '@/lib/utils/characters/choices/selections';

export const loadRefs: SystemHeroServer['loadRefs'] = ({
    campaignId,
    race,
    rules,
    states,
    db,
}) =>
    loadChoiceRefs(campaignId, race, {
        classMode:
            rules.classes.enabled && states.some((s) => s.classes.length > 0),
        backgroundIds: states.map((s) => s.backgroundId),
        db,
    });

export const loadBuildRefs: SystemHeroServer['loadBuildRefs'] = async ({
    character,
    race,
    rules,
    context,
}) => {
    const { campaignId } = character;

    const entries = heroClassEntries(character, rules);

    const classesById =
        entries.length > 0 ? await loadClassesById(campaignId, context) : {};

    const classMode = entries.some((e) => classesById[e.classId]);

    const state = choicesStateOf(character);

    const offersPicks =
        classMode || (!!race && readChoiceList(race.choices).length > 0);

    const [featsById, background] = await Promise.all([
        loadFeatsById(
            campaignId,
            offersPicks && selectionNeedsFeats(state, classMode),
            context?.featsById
        ),
        classMode && !context?.backgroundsById
            ? loadBackground(campaignId, state.backgroundId)
            : null,
    ]);

    return {
        classesById,
        featsById,
        backgroundsById:
            context?.backgroundsById ??
            (background ? { [background.id]: background } : {}),
    };
};
