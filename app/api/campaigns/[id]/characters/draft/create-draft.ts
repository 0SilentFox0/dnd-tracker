import { NextResponse } from 'next/server';

import { draftChoiceFields } from './draft-choices';
import { parseDraftBody } from './draft-class';
import { draftFields } from './draft-data';
import { resolveDraftParts } from './draft-resolve';
import { draftRejection } from './draft-rules';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { deriveCharacterDefaults } from '@/lib/server/characters/core/derive-character-defaults';
import {
    countPlayerCharacters,
    insertPlayerDraft,
} from '@/lib/server/characters/draft-store';
import { systemServerOf } from '@/lib/server/systems/lookup';
import { requireCampaignAccess } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/api-response';
import { heroInitiativeRange } from '@/lib/utils/characters/initiative-range';
import { columnViewDto } from '@/lib/utils/rules/systems/column-view';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import { statColumnsOf } from '@/lib/utils/rules/systems/stats';
import type { CharacterClassEntry } from '@/types/classes';

export async function createDraft(
    request: Request,
    campaignId: string
): Promise<NextResponse> {
    const access = await requireCampaignAccess(campaignId);

    if (access instanceof NextResponse) return access;

    const { campaign } = access;

    const drafts = systemServerOf(campaign.rules).drafts;

    if (drafts) return drafts.create(request, campaign, access);

    if (!statColumnsOf(ruleSystemOf(campaign.rules)).has('classes'))
        return errorResponse(API_ERRORS.SYSTEM_DRAFTS_UNSUPPORTED, 409);

    const parsed = await parseDraftBody(request, campaign);

    if (parsed instanceof NextResponse) return parsed;

    const { data } = parsed;

    const role =
        access.campaign.members.find((m) => m.userId === access.userId)?.role ??
        '';

    const reject = (existing: number) =>
        draftRejection({ role, existing, method: data.method, scores: data });

    const early = reject(
        await countPlayerCharacters(campaignId, access.userId)
    );

    if (early) return errorResponse(early, 400);

    const { avatar, asClass } = await resolveDraftParts(parsed, campaign);

    if (!avatar.ok)
        return errorResponse(avatar.message, 400, undefined, avatar.params);

    if (asClass && !asClass.ok)
        return errorResponse(asClass.error, asClass.status);

    const choices = await draftChoiceFields({
        campaignId,
        rules: campaign.rules,
        data,
        classes: asClass?.ok
            ? (asClass.fields.classes as unknown as CharacterClassEntry[])
            : [],
        classesById: parsed.asClass?.classesById,
    });

    if (!choices.ok) return choices.response;

    const spellSlots =
        asClass?.spellSlots ??
        (
            await deriveCharacterDefaults(campaignId, {
                level: 1,
                race: data.race,
            })
        ).spellSlots;

    const result = await insertPlayerDraft({
        campaignId,
        userId: access.userId,
        reject,
        data: {
            ...draftFields(data, campaign.rules, undefined, {
                initiative: heroInitiativeRange(campaign.rules).min,
                fields: { ...asClass?.fields, ...choices.fields },
            }),
            avatar: avatar.avatar ?? undefined,
            spellSlots,
        },
    });

    return 'error' in result
        ? errorResponse(result.error, 400)
        : NextResponse.json(
              columnViewDto(result.created, ruleSystemOf(campaign.rules))
          );
}
