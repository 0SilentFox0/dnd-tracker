import type { FeedbackStatus } from '@/lib/constants/platform/feedback';

export type FeedbackRow = {
    id: string;
    message: string;
    status: FeedbackStatus;
    createdAt: string;
    attachmentCount: number;
    user: { id: string; email: string; displayName: string };
};

export type FeedbackDetails = Omit<FeedbackRow, 'attachmentCount'> & {
    attachments: { label: string; url: string | null }[];
};

export type FeedbackPage = { items: FeedbackRow[]; next: string | null };

export type FeedbackUploadTicket = {
    bucket: string;
    path: string;
    token: string;
};
