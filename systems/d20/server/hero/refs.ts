import { heroClassEntries } from '../../rules/hero/entries';
import { loadClassesById } from './load-classes';

import 'server-only';
import { loadFeatsById } from '@/lib/server/systems/kit';
import type { SystemHeroServer } from '@/lib/server/systems/types';
import { readChoiceList } from '@/systems/d20/rules/choices/definitions/read';
import { choicesStateOf, selectionNeedsFeats } from '@/systems/d20/rules/choices/state';
import { loadBackground } from '@/systems/d20/server/hero/load-backgrounds';

export const loadBuildRefs: SystemHeroServer['loadBuildRefs'] = async ({
    character,
    race,
    rules,
    context,
}) => {
    const { campaignId } = character;

    const entries = heroClassEntries(character, rules);

    const classesById =
        entries.length > 0
            ? await loadClassesById(
                  campaignId,
                  entries.map((e) => e.classId),
                  context
              )
            : {};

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
