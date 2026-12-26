import { campaignGet, campaignPost, request } from './client';

import type {
    MarkMyNotificationsReadData,
    MarkNotificationsReadData,
    MyNotification,
    PlayerNotification,
} from '@/types/platform/notifications';

export const getNotifications = (campaignId: string) =>
    campaignGet<PlayerNotification[]>(campaignId, '/notifications');

export const markNotificationsRead = (
    campaignId: string,
    data: MarkNotificationsReadData
) => campaignPost<{ count: number }>(campaignId, '/notifications/read', data);

export const getMyNotifications = () =>
    request<MyNotification[]>('/api/notifications');

export const markMyNotificationsRead = (data: MarkMyNotificationsReadData) =>
    request<{ count: number }>('/api/notifications/read', {
        method: 'POST',
        body: JSON.stringify(data),
    });
