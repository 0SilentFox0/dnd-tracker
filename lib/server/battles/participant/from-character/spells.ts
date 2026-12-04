import type { BuildRefs } from './resources';

import { loadBackground } from '@/lib/server/backgrounds/load';
import { resolveSpellSlotsFromCharacter } from '@/lib/server/battles/participant/from-character-spell-slots';
import { systemServerOf } from '@/lib/server/systems/lookup';
import { readChoiceList } from '@/lib/utils/abilities/read';
import { buildCharacterSpellGrants } from '@/lib/utils/battle/participant/character-spell-grants';
import { loadFeatsById } from '@/lib/utils/battle/participant/load-feats';
import type {
    CampaignSpellContext,
    CharacterFromPrisma,
} from '@/lib/utils/battle/types/participant';
import { choicesStateOf } from '@/lib/utils/characters/choices/picks';
import {
    choiceSelections,
    selectionNeedsFeats,
} from '@/lib/utils/characters/choices/selections';
import { classSpellcastingAbility } from '@/lib/utils/characters/classes';
import { type Ruleset } from '@/lib/utils/rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BranchLevel } from '@/lib/utils/skills/progression';

export async function characterSpellcasting(
    character: CharacterFromPrisma,
    refs: BuildRefs,
    proficiencyBonus: number,
    context: CampaignSpellContext | undefined,
    rules: Ruleset
) {
    const { race, resolvedClasses, artifactRows, consumables } = refs;

    const choiceState = choicesStateOf(character);

    const raceChoiceDefs = race ? readChoiceList(race.choices) : [];

    const classMode = !!resolvedClasses;

    const selections =
        raceChoiceDefs.length > 0 || classMode
            ? choiceSelections({
                  race:
                      race && raceChoiceDefs.length > 0
                          ? {
                                id: race.id,
                                name: race.name,
                                choices: raceChoiceDefs,
                            }
                          : null,
                  background: classMode
                      ? context?.backgroundsById !== undefined
                          ? (context.backgroundsById[
                                choiceState.backgroundId ?? ''
                            ] ?? null)
                          : await loadBackground(
                                character.campaignId,
                                choiceState.backgroundId
                            )
                      : null,
                  backgroundChoices: choiceState.backgroundChoices,
                  backgroundFeatPicks: choiceState.backgroundFeatPicks,
                  raceChoices: choiceState.raceChoices,
                  classes: resolvedClasses ?? [],
                  feats: classMode ? choiceState.feats : [],
                  featsById: await loadFeatsById(
                      character.campaignId,
                      selectionNeedsFeats(choiceState, classMode),
                      context?.featsById
                  ),
                  level: character.level,
              })
            : null;

    const granted = selections?.spells.map((s) => s.spellId) ?? [];

    const rawKnown = character.knownSpells;

    const baseKnownSpells = Array.isArray(rawKnown)
        ? (rawKnown as unknown[]).map((id) => String(id)).filter(Boolean)
        : [];

    let knownSpells = baseKnownSpells;

    let schoolMastery: Record<string, BranchLevel> = {};

    for (const load of systemServerOf(rules).participant?.learnedSpells ?? []) {
        const learned = await load({ character, knownSpells, context });

        knownSpells = learned.knownSpells;
        schoolMastery = { ...schoolMastery, ...learned.schoolMastery };
    }

    const resolvedSpellSlots = await resolveSpellSlotsFromCharacter(
        character,
        context,
        resolvedClasses ?? undefined
    );

    const spellcastingAbility = resolvedClasses
        ? classSpellcastingAbility(
              resolvedClasses,
              character.spellcastingAbility
          )
        : character.spellcastingAbility;

    const { grants, pools: grantPools } = buildCharacterSpellGrants({
        selections,
        artifactRows,
        consumables,
        proficiencyBonus,
    });

    return {
        selections,
        schoolMastery,
        grantPools,
        spellcastingAbility,
        spellcasting: {
            spellcastingAbility: spellcastingAbility as
                | 'intelligence'
                | 'wisdom'
                | 'charisma'
                | undefined,
            spellSlots: resolvedSpellSlots,
            slotSpells: [
                ...new Set([...knownSpells, ...(selections?.slotSpells ?? [])]),
            ],
            knownSpells: [
                ...new Set([
                    ...knownSpells,
                    ...granted,
                    ...grants.map(({ spellId }) => spellId),
                ]),
            ],
            ...(grants.length > 0 && { grants }),
            ...(selections &&
                Object.keys(selections.spellAbility).length > 0 && {
                    abilityBySpell: selections.spellAbility,
                }),
        },
    };
}

export async function characterTalentGroups(
    character: CharacterFromPrisma,
    rules: Ruleset,
    context: CampaignSpellContext | undefined
) {
    const advancement = ruleSystemOf(rules).advancement;

    const talents = advancement?.talentsOf(character) ?? {};

    if (!advancement || Object.keys(talents).length === 0) return [];

    return advancement.talentGroups(
        talents,
        await loadFeatsById(character.campaignId, true, context?.featsById)
    );
}
