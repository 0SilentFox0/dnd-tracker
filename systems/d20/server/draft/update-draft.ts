import { NextResponse } from 'next/server';

import { loadRaceProgression, startingSlots } from '../hero/race-slots';
import { draftChoiceFields } from './draft-choices';
import { parseDraftBody } from './draft-class';
import { draftFields } from './draft-data';
import { resolveDraftParts } from './draft-resolve';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterStatus } from '@/lib/constants/characters';
import { errorResponse } from '@/lib/server/systems/kit';
import {
    loadOwnedDraftCharacter,
    updatePendingDraft,
} from '@/lib/server/systems/kit/hero';
import type { SystemDrafts } from '@/lib/server/systems/types';
import { columnViewDto } from '@/lib/utils/rules/systems/columns/column-view';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import { storedDraftChoices } from '@/systems/d20/rules/choices/state';
import { validateAbilityScores } from '@/systems/d20/rules/hero/ability-methods';

export const updateD20Draft: SystemDrafts['update'] = async (
    request,
    campaignId,
    characterId,
    { userId, campaign }
) => {
    const character = await loadOwnedDraftCharacter(campaignId, characterId);

    if (character instanceof NextResponse) return character;

    if (character.controlledBy !== userId)
        return errorResponse(API_ERRORS.FORBIDDEN, 403);

    if (character.status !== CharacterStatus.PENDING)
        return errorResponse(API_ERRORS.DRAFT_NOT_PENDING, 400);

    const parsed = await parseDraftBody(request, campaign);

    if (parsed instanceof NextResponse) return parsed;

    const { data } = parsed;

    if (!validateAbilityScores(data, data.method))
        return errorResponse(API_ERRORS.DRAFT_INVALID_SCORES, 400);

    if (
        data.race !== character.race &&
        !(await loadRaceProgression(campaignId, data.race))
    )
        return errorResponse(API_ERRORS.RACE_NOT_FOUND, 404);

    const { avatar, asClass } = await resolveDraftParts(parsed, campaign);

    if (!avatar.ok)
        return errorResponse(avatar.message, 400, undefined, avatar.params);

    if (asClass && !asClass.ok)
        return errorResponse(asClass.error, asClass.status);

    const kept = data.choices
        ? undefined
        : storedDraftChoices(character, data.race, parsed.asClass?.classId);

    const choices = await draftChoiceFields({
        campaignId,
        rules: campaign.rules,
        data: kept ? { ...data, choices: kept } : data,
        classes: asClass?.classes ?? [],
        stored: character,
    });

    if (!choices.ok) return choices.response;

    const slots =
        asClass?.spellSlots ??
        (data.race === character.race
            ? undefined
            : await startingSlots(campaignId, { level: 1, race: data.race }));

    const result = await updatePendingDraft(characterId, (current) => ({
        ...draftFields(data, campaign.rules, current.goals, {
            characteristics: current.characteristics,
            fields: { ...asClass?.fields, ...choices.fields },
        }),
        avatar: avatar.avatar,
        ...(slots && { spellSlots: slots }),
    }));

    return 'error' in result
        ? errorResponse(result.error, result.status)
        : NextResponse.json(
              columnViewDto(result.updated, ruleSystemOf(campaign.rules))
          );
};
