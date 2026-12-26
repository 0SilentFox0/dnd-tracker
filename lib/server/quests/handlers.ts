import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import {
    objectiveStateSchema,
    questSchema,
    questStatusSchema,
    questTrackingSchema,
    questUpdateSchema,
} from '@/lib/schemas/campaign/quests';
import { questScope, readQuests } from '@/lib/server/quests/store';
import { withAccess, withDM } from '@/lib/utils/api/access/as-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import type { QuestInput } from '@/types/campaign/quests';

const ACTION = 'quest operation';

export const listQuestsHandler = (campaignId: string) =>
    withAccess(campaignId, ACTION, async (access) => {
        return NextResponse.json(await readQuests(campaignId, access));
    });

export const saveQuestHandler = (
    req: Request,
    campaignId: string,
    questId?: string
) =>
    withDM(campaignId, ACTION, async () => {
        const data = questId
            ? await parseBody(questUpdateSchema, req)
            : await parseBody(questSchema, req);

        if (data instanceof NextResponse) return data;

        if (
            questId &&
            !(await prisma.quest.findFirst({
                where: { id: questId, campaignId },
                select: { id: true },
            }))
        )
            return errorResponse(API_ERRORS.NOT_FOUND, 404);

        if (
            data.markerId &&
            !(await prisma.worldMarker.findFirst({
                where: { id: data.markerId, map: { campaignId } },
                select: { id: true },
            }))
        )
            return errorResponse(API_ERRORS.NOT_FOUND, 404);

        const { objectives, ...fields } = data;

        const create = objectives?.map((o, sortOrder) => ({ ...o, sortOrder }));

        const row = questId
            ? await prisma.quest.update({
                  where: { id: questId, campaignId },
                  data: {
                      ...fields,
                      ...(create && { objectives: { deleteMany: {}, create } }),
                  },
              })
            : await prisma.quest.create({
                  data: {
                      ...(fields as Omit<QuestInput, 'objectives'>),
                      campaignId,
                      objectives: { create },
                  },
              });

        return NextResponse.json(
            { id: row.id },
            { status: questId ? 200 : 201 }
        );
    });

export const deleteQuestHandler = (campaignId: string, questId: string) =>
    withDM(campaignId, ACTION, async () => {
        const result = await prisma.quest.deleteMany({
            where: { id: questId, campaignId },
        });

        return result.count
            ? NextResponse.json({ success: true })
            : errorResponse(API_ERRORS.NOT_FOUND, 404);
    });

const updatedOrNotFound = (count: number) =>
    count
        ? NextResponse.json({ success: true })
        : errorResponse(API_ERRORS.NOT_FOUND, 404);

export const setQuestStatusHandler = (
    req: Request,
    campaignId: string,
    questId: string
) =>
    withDM(campaignId, ACTION, async () => {
        const data = await parseBody(questStatusSchema, req);

        if (data instanceof NextResponse) return data;

        const result = await prisma.quest.updateMany({
            where: { id: questId, campaignId },
            data: { status: data.status },
        });

        return updatedOrNotFound(result.count);
    });

export const setObjectiveStateHandler = (
    req: Request,
    campaignId: string,
    questId: string,
    objectiveId: string
) =>
    withDM(campaignId, ACTION, async () => {
        const data = await parseBody(objectiveStateSchema, req);

        if (data instanceof NextResponse) return data;

        const result = await prisma.questObjective.updateMany({
            where: { id: objectiveId, questId, quest: { campaignId } },
            data: {
                completed: data.state === 'completed',
                failed: data.state === 'failed',
            },
        });

        return updatedOrNotFound(result.count);
    });

export const trackQuestHandler = (
    req: Request,
    campaignId: string,
    questId: string
) =>
    withAccess(campaignId, ACTION, async (access) => {
        const data = await parseBody(questTrackingSchema, req);

        if (data instanceof NextResponse) return data;

        const quest = await prisma.quest.findFirst({
            where: { id: questId, ...questScope(campaignId, access.isDM) },
            select: { id: true },
        });

        if (!quest) return errorResponse(API_ERRORS.NOT_FOUND, 404);

        const key = { questId, userId: access.userId };

        if (data.tracked)
            await prisma.questTracking.upsert({
                where: { questId_userId: key },
                create: key,
                update: {},
            });
        else await prisma.questTracking.deleteMany({ where: key });

        return NextResponse.json({ success: true });
    });
