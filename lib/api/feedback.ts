import { request } from './client';

import type { FeedbackStatus } from '@/lib/constants/platform/feedback';
import { createClient } from '@/lib/supabase/client';
import { asNetworkError } from '@/lib/utils/api/network-error';
import type {
    FeedbackDetails,
    FeedbackPage,
    FeedbackUploadTicket,
} from '@/types/platform/feedback';

export const submitFeedback = (message: string, attachments: string[]) =>
    request<{ id: string }>('/api/feedback', {
        method: 'POST',
        body: JSON.stringify({ message, attachments }),
    });

export async function uploadFeedbackImage(file: File): Promise<string> {
    const ticket = await request<FeedbackUploadTicket>('/api/feedback/upload', {
        method: 'POST',
        body: JSON.stringify({ contentType: file.type }),
    });

    const { error } = await createClient()
        .storage.from(ticket.bucket)
        .uploadToSignedUrl(ticket.path, ticket.token, file, {
            contentType: file.type,
        });

    if (error) throw asNetworkError(error);

    return ticket.path;
}

export const getAdminFeedback = (cursor?: string) =>
    request<FeedbackPage>(
        `/api/admin/feedback${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`,
        { cache: 'no-store' }
    );

export const getAdminFeedbackItem = (id: string) =>
    request<FeedbackDetails>(`/api/admin/feedback/${encodeURIComponent(id)}`, {
        cache: 'no-store',
    });

export const updateAdminFeedbackStatus = (id: string, status: FeedbackStatus) =>
    request<{ id: string; status: FeedbackStatus }>(
        `/api/admin/feedback/${encodeURIComponent(id)}`,
        { method: 'PATCH', body: JSON.stringify({ status }) }
    );
