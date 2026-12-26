import { NextResponse } from 'next/server';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterLogKind } from '@/lib/constants/characters/log';
import { prisma } from '@/lib/db';
import { dmAnswerSchema } from '@/lib/schemas/campaign/dm-requests';
import { notifyCharacterOwners } from '@/lib/server/notifications/notify';
import { markRead } from '@/lib/server/notifications/store';
import { withDM } from '@/lib/utils/api/access/as-dm';
import { parseBody } from '@/lib/utils/api/request/parse-body';
import { errorResponse } from '@/lib/utils/api/response/api-response';
import type { DmRequest } from '@/types/campaign/campaigns';

const LIST_LIMIT = 50;

const text = (v: unknown) => (typeof v === 'string' && v ? v : null);

export function listDmRequestsHandler(campaignId: string) {
    return withDM(campaignId, 'dm requests list', async () => {
        const rows = await prisma.characterLog.findMany({
            where: { campaignId, kind: CharacterLogKind.DM_REQUEST },
            orderBy: { createdAt: 'desc' },
            take: LIST_LIMIT,
            select: {
                id: true,
                characterId: true,
                data: true,
                createdAt: true,
                character: { select: { name: true } },
            },
        });

        const items: DmRequest[] = rows.map((r) => {
            const d = (r.data ?? {}) as Record<string, unknown>;

            return {
                id: r.id,
                characterId: r.characterId,
                characterName: r.character.name,
                spellName: text(d.name) ?? '',
                question: text(d.question),
                answer: text(d.answer),
                answeredAt: text(d.answeredAt),
                createdAt: r.createdAt.toISOString(),
            };
        });

        items.sort((a, b) => Number(!!a.answer) - Number(!!b.answer));

        return NextResponse.json(items);
    });
}

export function answerDmRequestHandler(
    req: Request,
    campaignId: string,
    logId: string
) {
    return withDM(campaignId, 'dm request answer', async (access) => {
        const body = await parseBody(dmAnswerSchema, req);

        if (body instanceof NextResponse) return body;

        const row = await prisma.characterLog.findFirst({
            where: { id: logId, campaignId, kind: CharacterLogKind.DM_REQUEST },
            select: { id: true, characterId: true, data: true },
        });

        if (!row) return errorResponse(API_ERRORS.NOT_FOUND, 404);

        const answeredAt = new Date().toISOString();

        await prisma.characterLog.update({
            where: { id: row.id },
            data: {
                data: {
                    ...((row.data ?? {}) as Record<string, unknown>),
                    answer: body.answer,
                    answeredAt,
                },
            },
        });

        await notifyCharacterOwners({
            campaignId,
            actorUserId: access.userId,
            events: [
                {
                    characterId: row.characterId,
                    type: 'dmAnswer',
                    refId: row.id,
                },
            ],
        });

        await markRead(access.userId, {
            campaignId,
            types: ['dmRequest'],
            refIds: [row.id],
        });

        return NextResponse.json({
            id: row.id,
            answer: body.answer,
            answeredAt,
        });
    });
}
