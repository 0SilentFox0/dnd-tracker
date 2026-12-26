import {
    FEEDBACK_PAGE_SIZE,
    FEEDBACK_STATUSES,
    type FeedbackStatus,
} from '@/lib/constants/platform/feedback';
import { prisma } from '@/lib/db';

const AUTHOR = { select: { id: true, email: true, displayName: true } };

const normalize = <T extends { attachments: unknown; status: string }>(
    row: T
) => ({
    ...row,
    attachments: Array.isArray(row.attachments)
        ? row.attachments.filter(
              (path): path is string => typeof path === 'string'
          )
        : [],
    status: FEEDBACK_STATUSES.includes(row.status as FeedbackStatus)
        ? (row.status as FeedbackStatus)
        : 'todo',
});

export async function submitFeedback(
    userId: string,
    message: string,
    attachments: string[]
) {
    return prisma.feedback.create({
        data: { userId, message, attachments },
        select: { id: true, createdAt: true },
    });
}

export async function listFeedback(cursor?: string) {
    const rows = await prisma.feedback.findMany({
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: FEEDBACK_PAGE_SIZE + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        select: {
            id: true,
            message: true,
            attachments: true,
            status: true,
            createdAt: true,
            user: AUTHOR,
        },
    });

    const page = rows.slice(0, FEEDBACK_PAGE_SIZE).map(normalize);

    return {
        items: page,
        next:
            rows.length > FEEDBACK_PAGE_SIZE ? page[page.length - 1].id : null,
    };
}

export async function getFeedback(id: string) {
    const row = await prisma.feedback.findUnique({
        where: { id },
        select: {
            id: true,
            message: true,
            attachments: true,
            status: true,
            createdAt: true,
            user: AUTHOR,
        },
    });

    return row ? normalize(row) : null;
}

export async function updateFeedbackStatus(id: string, status: FeedbackStatus) {
    return prisma.feedback.update({
        where: { id },
        data: { status },
        select: { id: true, status: true },
    });
}
