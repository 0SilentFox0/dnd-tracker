import { NextResponse } from 'next/server';

import { draftChoiceFields } from '../../draft/draft-choices';
import { parseDraftBody } from '../../draft/draft-class';
import { draftFields } from '../../draft/draft-data';
import { resolveDraftParts } from '../../draft/draft-resolve';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterStatus } from '@/lib/constants/characters';
import { deriveCharacterDefaults } from '@/lib/server/characters/core/derive-character-defaults';
import {
    loadOwnedDraftCharacter,
    updatePendingDraft,
} from '@/lib/server/characters/draft-store';
import { systemServerOf } from '@/lib/server/systems/lookup';
import { requireCampaignAccess } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/api-response';
import { storedDraftChoices } from '@/lib/utils/characters/choices/picks';
import { validateAbilityScores } from '@/lib/utils/characters/generate';
import { columnViewDto } from '@/lib/utils/rules/systems/column-view';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import type { CharacterClassEntry } from '@/types/classes';

export async function updateDraft(
    request: Request,
    campaignId: string,
    characterId: string
): Promise<NextResponse> {
    const access = await requireCampaignAccess(campaignId);

    if (access instanceof NextResponse) return access;

    const drafts = systemServerOf(access.campaign.rules).drafts;

    if (drafts) return drafts.update(request, campaignId, characterId, access);

    const character = await loadOwnedDraftCharacter(campaignId, characterId);

    if (character instanceof NextResponse) return character;

    if (character.controlledBy !== access.userId)
        return errorResponse(API_ERRORS.FORBIDDEN, 403);

    if (character.status !== CharacterStatus.PENDING)
        return errorResponse(API_ERRORS.DRAFT_NOT_PENDING, 400);

    const { campaign } = access;

    const parsed = await parseDraftBody(request, campaign);

    if (parsed instanceof NextResponse) return parsed;

    const { data } = parsed;

    if (!validateAbilityScores(data, data.method))
        return errorResponse(API_ERRORS.DRAFT_INVALID_SCORES, 400);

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
        classes: asClass?.ok
            ? (asClass.fields.classes as unknown as CharacterClassEntry[])
            : [],
        classesById: asClass?.ok ? parsed.asClass?.classesById : undefined,
        storedSkills: character.skills,
    });

    if (!choices.ok) return choices.response;

    const raceChanged = data.race !== character.race;

    const slots =
        asClass?.spellSlots ??
        (raceChanged
            ? (
                  await deriveCharacterDefaults(campaignId, {
                      level: 1,
                      race: data.race,
                  })
              ).spellSlots
            : undefined);

    const result = await updatePendingDraft(characterId, (current) => ({
        ...draftFields(data, campaign.rules, character.goals, {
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
}
