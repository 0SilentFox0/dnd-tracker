'use client';

import { useSessionUser } from '@/lib/hooks/auth';
import { useNotificationsSync } from '@/lib/hooks/notifications';

export function NotificationsSync() {
    const user = useSessionUser();

    useNotificationsSync(user?.email ? user.id : null);

    return null;
}
