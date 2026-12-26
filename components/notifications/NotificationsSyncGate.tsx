'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';

import { AUTH_SCREENS } from '@/lib/constants/platform/site';

const NotificationsSync = dynamic(() =>
    import('@/components/notifications/NotificationsSync').then(
        (m) => m.NotificationsSync,
    ),
);

export function NotificationsSyncGate() {
    const pathname = usePathname();

    if (AUTH_SCREENS.some((p) => pathname?.startsWith(p))) return null;

    return <NotificationsSync />;
}
