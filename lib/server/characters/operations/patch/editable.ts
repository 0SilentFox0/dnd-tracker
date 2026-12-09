import { errorStatusMessage } from '../../operation-runner';
import type { Campaign, CharacterRecord, Gate, Parsed } from './types';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { applyClasses } from '@/lib/server/characters/apply-classes';
import {
    buildCharacterUpdateData,
    resolveFinalLevel,
    tableSlots,
} from '@/lib/server/characters/core/build-character-update-data';
import { loadRaceProgression } from '@/lib/server/characters/core/load-race-progression';
import { resolveCharacterOwner } from '@/lib/server/characters/core/resolve-character-owner';
import { normalizeCharacterInput } from '@/lib/server/characters/core/system-fields';
import { ContentError } from '@/lib/server/content/errors';
import { systemServerOf } from '@/lib/server/systems/lookup';
import { keepStoredPicks } from '@/lib/utils/characters/choices/picks';
import { heroInitiativeRange } from '@/lib/utils/characters/initiative-range';
import { seenLevelOnLevelChange } from '@/lib/utils/characters/seen-level';
import { fromJson } from '@/lib/utils/common/json';
import { allLevelResets, ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SpellSlots } from '@/lib/utils/spells/spell-slots';
import type { SpellSlotProgression } from '@/types/races';

export async function editableData({ access, character }: Gate, input: Parsed) {
    const { userId, campaign, isDM } = access;

    const parsed = normalizeCharacterInput(
        ruleSystemOf(campaign.rules),
        input,
        campaign.rules,
        'update'
    );

    if (parsed.initiative !== undefined) {
        const { min: heroMin, max: heroMax } = heroInitiativeRange(
            campaign.rules
        );

        if (parsed.initiative < heroMin || parsed.initiative > heroMax)
            throw new ContentError(
                API_ERRORS.INITIATIVE_OUT_OF_RANGE_DETAIL,
                400,
                undefined,
                { min: heroMin, max: heroMax }
            );
    }

    const data = isDM
        ? parsed
        : ({
              ...parsed,
              level: undefined,
              classes: undefined,
              archetype: undefined,
              avatar: undefined,
              controlledBy: character.controlledBy,
              type: character.type,
          } as typeof parsed);

    if (!isDM && data.knownSpells !== undefined)
        await systemServerOf(campaign.rules).guardKnownSpells?.({
            campaignId: character.campaignId,
            characteristics: character.characteristics,
            current: Array.isArray(character.knownSpells)
                ? character.knownSpells.map(String)
                : [],
            next: data.knownSpells,
        });

    const characteristics = ruleSystemOf(campaign.rules).characteristics;

    if (!isDM && data.characteristics)
        data.characteristics = (characteristics.reconcile?.(
            character.characteristics,
            data.characteristics,
            { isDM: false }
        ) ?? data.characteristics) as typeof data.characteristics;

    if (isDM && data.controlledBy !== undefined) {
        const owner = await resolveCharacterOwner(
            character.campaignId,
            userId,
            {
                type: character.type as 'player' | 'npc_hero',
                controlledBy: data.controlledBy ?? character.controlledBy ?? '',
            }
        );

        if ('error' in owner) return { early: errorStatusMessage(owner.error) };

        data.controlledBy = owner.controlledBy;
    }

    return { data };
}

export type ClassesResult = Awaited<ReturnType<typeof resolveClasses>>;

export async function resolveClasses(
    campaign: Campaign,
    character: CharacterRecord,
    data: Parsed
) {
    const classesInput = data.classes
        ? keepStoredPicks(data.classes, character.classes)
        : undefined;

    const applied = classesInput
        ? await applyClasses({
              campaignId: character.campaignId,
              rules: campaign.rules,
              maxLevel: campaign.maxLevel,
              entries: classesInput,
              spellcastingAbility:
                  data.spellcastingAbility ?? character.spellcastingAbility,
          })
        : null;

    if (applied && !applied.ok)
        throw new ContentError(
            applied.error,
            applied.status,
            undefined,
            applied.params
        );

    const fromClasses = applied?.data ?? null;

    const hadClasses =
        Array.isArray(character.classes) && character.classes.length > 0;

    const clearingClasses = Boolean(applied) && !fromClasses && hadClasses;

    const bodyData = fromClasses ? { ...data, level: undefined } : data;

    const finalLevel = fromClasses?.level ?? resolveFinalLevel(character, data);

    if (finalLevel > character.level && finalLevel > campaign.maxLevel) {
        throw new ContentError(API_ERRORS.MAX_LEVEL_EXCEEDED, 422, undefined, {
            max: campaign.maxLevel,
        });
    }

    return { classesInput, fromClasses, clearingClasses, bodyData, finalLevel };
}

export async function computeUpdate(
    gate: Gate,
    data: Parsed,
    resolved: ClassesResult
) {
    const { campaign } = gate.access;

    const { character } = gate;

    const { fromClasses, clearingClasses, bodyData, finalLevel } = resolved;

    const needsRace =
        !fromClasses && (finalLevel !== character.level || clearingClasses);

    const race = needsRace
        ? await loadRaceProgression(
              character.campaignId,
              data.race ?? character.race
          )
        : null;

    const computed = buildCharacterUpdateData({
        character,
        data: bodyData,
        campaign,
        race,
        resets: allLevelResets(),
    });

    const classSeenLevel = fromClasses
        ? seenLevelOnLevelChange(
              character.level,
              finalLevel,
              character.seenLevel ?? null
          )
        : undefined;

    const progression = Array.isArray(race?.spellSlotProgression)
        ? fromJson<SpellSlotProgression[]>(race.spellSlotProgression)
        : null;

    const restoredSlots = clearingClasses
        ? tableSlots(
              finalLevel,
              (data.spellSlots ?? character.spellSlots) as SpellSlots | null,
              progression,
              campaign.maxLevel
          )
        : undefined;

    return { computed, classSeenLevel, restoredSlots };
}
