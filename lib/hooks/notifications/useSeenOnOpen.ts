'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { useMarkRead } from './useMarkRead';
import { useNotifications } from './useNotifications';

import { unreadOfTypes } from '@/lib/utils/notifications/select';
import type { NotificationType } from '@/types/platform/notifications';

const NONE: ReadonlySet<string> = new Set();

export function useSeenOnOpen(
    campaignId: string,
    {
        types,
        enabled = true,
    }: { types: readonly NotificationType[]; enabled?: boolean }
): ReadonlySet<string> {
    const { data } = useNotifications(campaignId, { enabled });

    const { markRead } = useMarkRead(campaignId);

    const [seen, setSeen] = useState<ReadonlySet<string>>(NONE);

    const handled = useRef<unknown>(null);

    const typesKey = types.join(',');

    const handle = useEffectEvent((fresh: NonNullable<typeof data>) => {
        const unread = unreadOfTypes(fresh, types);

        if (!unread.length) return;

        setSeen((prev) => new Set([...prev, ...unread.map((n) => n.refId)]));
        void markRead({ types: [...types] });
    });

    useEffect(() => {
        if (!enabled || !data || handled.current === data) return;

        handled.current = data;
        handle(data);
    }, [enabled, data, typesKey]);

    return seen;
}
