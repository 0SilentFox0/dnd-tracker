import { z } from 'zod';

import {
    FEEDBACK_IMAGE_TYPES,
    FEEDBACK_MAX_IMAGES,
    FEEDBACK_MAX_MESSAGE_CHARS,
    FEEDBACK_STATUSES,
} from '@/lib/constants/platform/feedback';

export const feedbackUploadSchema = z.object({
    contentType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
});

export const feedbackSubmitSchema = z.object({
    message: z.string().trim().min(1).max(FEEDBACK_MAX_MESSAGE_CHARS),
    attachments: z.array(z.string().max(200)).max(FEEDBACK_MAX_IMAGES),
});

export const feedbackStatusSchema = z.object({
    status: z.enum(FEEDBACK_STATUSES),
});

export const isFeedbackImageType = (
    value: string
): value is keyof typeof FEEDBACK_IMAGE_TYPES =>
    Object.hasOwn(FEEDBACK_IMAGE_TYPES, value);
