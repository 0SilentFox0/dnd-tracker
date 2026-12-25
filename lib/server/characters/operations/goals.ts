import { requireCharacterOf } from '../access';
import {
    characterRoute,
    defineCharacterOperation,
    gateOptions,
} from '../operation-runner';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { parseGoals, putGoalsSchema } from '@/lib/schemas/character-goals';
import { lockCharacters } from '@/lib/server/characters/lock';
import { mergeDmGoals, mergePlayerGoals } from '@/lib/utils/characters/goals';
import { toInputJson } from '@/lib/utils/common/json';
import type { CharacterGoal } from '@/types/character-state';

export const goalsOperation = defineCharacterOperation({
    name: 'goals',
    action: 'update character goals',
    schema: putGoalsSchema,
    parseMessage: API_ERRORS.CHARACTER_GOALS_INVALID,
    gate: (ctx) =>
        requireCharacterOf(
            ctx.campaignId,
            prisma.character.findUnique({
                where: { id: ctx.characterId },
                select: {
                    id: true,
                    campaignId: true,
                    controlledBy: true,
                },
            }),
            {
                ...gateOptions(ctx),
                notFound: API_ERRORS.NOT_FOUND,
                foreign404: true,
            }
        ),
    run: async ({ access, character }, parsed) =>
        prisma.$transaction(async (tx) => {
            await lockCharacters(tx, [character.id]);

            const row = await tx.character.findUnique({
                where: { id: character.id },
                select: { goals: true },
            });

            const current = parseGoals(row?.goals);

            const goals: CharacterGoal[] = access.isDM
                ? mergeDmGoals(current, parsed.goals, parsed.seen)
                : mergePlayerGoals(current, parsed.goals);

            const updated = await tx.character.update({
                where: { id: character.id },
                data: { goals: toInputJson(goals) },
                select: { goals: true },
            });

            return { goals: parseGoals(updated.goals) };
        }),
});

export const PUT = characterRoute(goalsOperation);
