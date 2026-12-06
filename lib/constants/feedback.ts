export const FEEDBACK_BUCKET = 'user-feedback';
export const FEEDBACK_MAX_IMAGES = 5;
export const FEEDBACK_MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const FEEDBACK_MAX_MESSAGE_CHARS = 5000;
export const FEEDBACK_IMAGE_TYPES = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
} as const;
export const FEEDBACK_PAGE_SIZE = 50;

export const FEEDBACK_STATUSES = [
    'todo',
    'in_progress',
    'done',
    'rejected',
] as const;

export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];
