import { prisma } from '@/lib/db';
import { FEEDBACK_STATUSES, type FeedbackStatus } from '@/lib/server/feedback/constants';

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

export async function listFeedback() {
    const rows = await prisma.feedback.findMany({
        orderBy: { createdAt: 'desc' },
        select: {
            id: true,
            message: true,
            attachments: true,
            status: true,
            createdAt: true,
            user: { select: { id: true, email: true, displayName: true } },
        },
    });

    return rows.map((row) => ({
        ...row,
        attachments: Array.isArray(row.attachments)
            ? row.attachments.filter((path): path is string => typeof path === 'string')
            : [],
        status: FEEDBACK_STATUSES.includes(row.status as FeedbackStatus)
            ? (row.status as FeedbackStatus)
            : 'todo',
    }));
}

export async function getFeedback(id: string) {
    const row = await prisma.feedback.findUnique({
        where: { id },
        select: { id: true, message: true, attachments: true, status: true, createdAt: true,
            user: { select: { id: true, email: true, displayName: true } } },
    });

    if (!row) return null;

    return {
        ...row,
        attachments: Array.isArray(row.attachments)
            ? row.attachments.filter((path): path is string => typeof path === 'string')
            : [],
    };
}

export async function updateFeedbackStatus(id: string, status: FeedbackStatus) {
    return prisma.feedback.update({ where: { id }, data: { status } });
}
