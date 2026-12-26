import { NextResponse } from 'next/server';

import {
    buildSheetFor,
    loadSheetCharacter,
    type SheetView,
} from './sheet-handler';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { operationAccess } from '@/lib/server/characters/operation-context';
import type { Actor } from '@/lib/utils/api/access/actor';
import { requireCampaignAccess } from '@/lib/utils/api/api-auth';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import { handleApiError } from '@/lib/utils/api/response/error-handler';
import type { Ruleset } from '@/lib/utils/rules';

export type KnownAccess = {
    userId: string;
    isDM: boolean;
    maxLevel: number;
    rules: Ruleset;
    allowPlayerEdit?: boolean;
};

export const parseSheetView = (value: string | null): SheetView =>
    value === 'summary' ? 'summary' : 'full';

/** `GET …/sheet` with its access rules; the profile pages reuse it for the first HTML (`known` skips the repeated membership query). */
export async function readCharacterSheet(
    {
        id,
        characterId,
        known,
        view,
    }: {
        id: string;
        characterId: string;
        known?: KnownAccess;
        view?: SheetView;
    },
    actor?: Actor
): Promise<NextResponse> {
    try {
        const access = known
            ? null
            : actor
              ? await operationAccess(id, false, actor)
              : await requireCampaignAccess(id, false);

        if (access instanceof NextResponse) return access;

        const character = await loadSheetCharacter(characterId);

        if (!character || character.campaignId !== id)
            return errorResponse(API_ERRORS.NOT_FOUND, 404);

        const userId = known?.userId ?? access?.userId;

        const isDM = known ? known.isDM : access?.isDM === true;

        const isOwner = character.controlledBy === userId;

        if (!isDM && !isOwner) return errorResponse(API_ERRORS.FORBIDDEN, 403);

        return NextResponse.json(
            await buildSheetFor(
                character,
                { isDM, isOwner },
                {
                    maxLevel: (known?.maxLevel ??
                        access?.campaign.maxLevel) as number,
                    rules: (known?.rules ?? access?.campaign.rules) as Ruleset,
                    allowPlayerEdit:
                        known?.allowPlayerEdit ??
                        access?.campaign.allowPlayerEdit,
                },
                { view }
            )
        );
    } catch (error) {
        return handleApiError(error, { action: 'fetch character sheet' });
    }
}
