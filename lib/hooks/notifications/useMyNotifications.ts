'use client';

import { useQuery } from '@tanstack/react-query';

import { notificationKeys } from './keys';

import { getMyNotifications } from '@/lib/api/notifications';

const STALE_MS = 60_000;

export function useMyNotifications({
    enabled = true,
}: { enabled?: boolean } = {}) {
    const live = !!process.env.NEXT_PUBLIC_PUSHER_KEY;

    return useQuery({
        queryKey: notificationKeys.mine(),
        queryFn: getMyNotifications,
        enabled,
        staleTime: STALE_MS,
        refetchInterval: live ? false : STALE_MS,
    });
}
