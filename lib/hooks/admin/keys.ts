import type { AdminRange } from '@/types/platform/admin';

export const adminKeys = {
    all: ['admin'] as const,
    usersAll: ['admin', 'users'] as const,
    me: (userId: string) => ['admin', 'me', userId] as const,
    overview: (range: AdminRange) => ['admin', 'overview', range] as const,
    users: (params: unknown) => ['admin', 'users', params] as const,
    user: (id: string) => ['admin', 'user', id] as const,
    campaign: (id: string) => ['admin', 'campaign', id] as const,
    security: (days: number) => ['admin', 'security', days] as const,
};
