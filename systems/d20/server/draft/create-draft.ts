import { NextResponse } from 'next/server';

import { startingSlots } from '../hero/race-slots';
import { draftChoiceFields } from './draft-choices';
import { parseDraftBody } from './draft-class';
import { draftFields } from './draft-data';
import { resolveDraftParts } from './draft-resolve';
import { draftRejection } from './draft-rules';

import {
    countPlayerCharacters,
    insertPlayerDraft,
} from '@/lib/server/characters/draft-store';
import { errorResponse } from '@/lib/server/systems/kit';
import type { SystemDrafts } from '@/lib/server/systems/types';
import { heroInitiativeRange } from '@/lib/utils/characters/initiative-range';
import { columnViewDto } from '@/lib/utils/rules/systems/column-view';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';

export const createD20Draft: SystemDrafts['create'] = async (
    request,
    campaign,
    { userId }
) => {
    const campaignId = campaign.id;

    const parsed = await parseDraftBody(request, campaign);

    if (parsed instanceof NextResponse) return parsed;

    const { data } = parsed;

    const role = campaign.members.find((m) => m.userId === userId)?.role ?? '';

    const reject = (existing: number) =>
        draftRejection({ role, existing, method: data.method, scores: data });

    const early = reject(await countPlayerCharacters(campaignId, userId));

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
        classes: asClass?.classes ?? [],
    });

    if (!choices.ok) return choices.response;

    const spellSlots =
        asClass?.spellSlots ??
        (await startingSlots(campaignId, { level: 1, race: data.race }));

    const result = await insertPlayerDraft({
        campaignId,
        userId,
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
};
