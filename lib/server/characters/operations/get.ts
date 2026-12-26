import { z } from 'zod';

import { gateCharacter } from '../access';
import {
    defineCharacterOperation,
    executeCharacterRoute,
    memberScope,
    orThrow,
} from '../operation-runner';
import { readOwnNotes } from '../private-notes';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { campaignForViewer } from '@/lib/server/campaigns/viewer-campaign';
import { PUBLIC_USER_SELECT } from '@/lib/server/users/db-user';
import type { Actor } from '@/lib/utils/api/access/actor';
import { hideScales } from '@/lib/utils/characters/resources/scales';
import { withOwnStarts } from '@/lib/utils/rules/scales/own-start';
import { flattenStoredColumns } from '@/lib/utils/rules/systems/columns/column-view';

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
                            omit: { aiInstructions: true, coverImage: true },
                            include: { members: { where: { userId } } },
                        },
                    },
                }),
                false,
                undefined,
                access,
                API_ERRORS.NOT_FOUND
            )
        );

        const { campaign, ...rest } = character;

        const own = await readOwnNotes(
            userId,
            character.controlledBy === userId ? [characterId] : []
        );

        const knownSpells = Array.isArray(rest.knownSpells)
            ? rest.knownSpells
            : [];

        return {
            ...flattenStoredColumns(
                withOwnStarts(
                    isDM ? rest : hideScales(rest, access.campaign.rules)
                )
            ),
            campaign: campaignForViewer(campaign, isDM),
            ...(own.has(characterId) && { notes: own.get(characterId) }),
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
