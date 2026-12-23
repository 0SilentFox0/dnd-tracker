import { z } from 'zod';

import { gateCharacter } from '../access';
import {
    defineCharacterOperation,
    executeCharacterRoute,
    memberScope,
    orThrow,
} from '../operation-runner';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { campaignForViewer } from '@/lib/server/campaigns/viewer-campaign';
import { PUBLIC_USER_SELECT } from '@/lib/server/users/db-user';
import type { Actor } from '@/lib/utils/api/actor';
import { flattenStoredColumns } from '@/lib/utils/rules/systems/column-view';

export const getOperation = defineCharacterOperation({
    name: 'get',
    action: 'fetch character',
    schema: z.object({ characterId: z.string() }),
    unlocked: true,
    gate: memberScope,
    query: ({ params }) => ({ characterId: params.characterId }),
    run: async ({ access, campaignId }, { characterId }) => {
        const { userId, isDM } = access;

        const { character } = await orThrow(
            gateCharacter(
                campaignId,
                prisma.character.findUnique({
                    where: { id: characterId },
                    include: {
                        user: { select: PUBLIC_USER_SELECT },
                        inventory: true,
                        campaign: {
                            omit: { aiInstructions: true },
                            include: { members: { where: { userId } } },
                        },
                    },
                }),
                false,
                undefined,
                access,
                API_ERRORS.NOT_FOUND,
                true
            )
        );

        const { notes, campaign, ...rest } = character;

        const knownSpells = Array.isArray(rest.knownSpells)
            ? rest.knownSpells
            : [];

        // notes are private: the DM does not see them
        return {
            ...flattenStoredColumns(rest),
            campaign: campaignForViewer(campaign, isDM),
            ...(character.controlledBy === userId && { notes }),
            knownSpells,
        };
    },
});

export const readCharacter = (
    campaignId: string,
    characterId: string,
    actor?: Actor
) =>
    executeCharacterRoute(getOperation, {
        campaignId,
        params: { characterId },
        actor,
    });
