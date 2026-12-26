import { NextResponse } from 'next/server';

import { requireCharacterRecord } from '../../access';
import { gateOptions } from '../../operation-runner';
import {
    characterHandler,
    defineCharacterOperation,
} from '../../operation-runner';
import { assertHeroUnchanged, patchCore } from './write';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterStatus } from '@/lib/constants/characters';
import { BODY_LIMITS } from '@/lib/constants/platform/body-limits';
import { prisma } from '@/lib/db';
import { updateCharacterSchema } from '@/lib/server/characters/core/input/update-character-schema';
import { ContentError } from '@/lib/server/content/errors';
import { resolveAvatarForPersistence } from '@/lib/supabase/storage/avatar-storage';
import type { Actor } from '@/lib/utils/api/access/actor';
import { errorResponse } from '@/lib/utils/api/response/api-response';

export const patchOperation = defineCharacterOperation({
    name: 'patch',
    action: 'update character',
    schema: updateCharacterSchema,
    maxBodyBytes: BODY_LIMITS.inlineImage,
    gate: async (ctx) => {
        const gate = await requireCharacterRecord(
            ctx.campaignId,
            ctx.characterId,
            { ...gateOptions(ctx), notFound: API_ERRORS.NOT_FOUND }
        );

        if (gate instanceof NextResponse) return gate;

        const { access, character } = gate;

        if (
            !access.isDM &&
            !(
                character.controlledBy === access.userId &&
                access.campaign.allowPlayerEdit
            )
        )
            return errorResponse(API_ERRORS.FORBIDDEN, 403);

        if (!access.isDM && character.status === CharacterStatus.PENDING)
            return errorResponse(API_ERRORS.DRAFT_EDIT_VIA_DRAFT, 403);

        return gate;
    },
    prepare: async ({ access, character }, data) => {
        if (!access.isDM || data.avatar === undefined) return data;

        if (data._base) await assertHeroUnchanged(prisma, character.id, data);

        const avatar = await resolveAvatarForPersistence(data.avatar, {
            campaignId: character.campaignId,
            current: character.avatar,
        });

        if (!avatar.ok)
            throw new ContentError(
                avatar.message,
                400,
                undefined,
                avatar.params
            );

        return { ...data, avatar: avatar.avatar };
    },
    run: patchCore,
});

const patch = characterHandler(patchOperation);

export const patchCharacter = (
    request: Request,
    campaignId: string,
    characterId: string,
    actor?: Actor
) => patch(request, campaignId, characterId, actor);
