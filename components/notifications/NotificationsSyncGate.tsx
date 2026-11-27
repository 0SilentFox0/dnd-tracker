'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';

import { STATIC_PUBLIC_PATHS } from '@/lib/constants/site';

const NotificationsSync = dynamic(() =>
    import('@/components/notifications/NotificationsSync').then(
        (m) => m.NotificationsSync,
    ),
);

const AUTH_SCREENS = [
    '/sign-in',
    '/sign-up',
    '/forgot-password',
    '/reset-password',
];

export function NotificationsSyncGate() {
    const pathname = usePathname();

    if (
        (pathname && STATIC_PUBLIC_PATHS.includes(pathname)) ||
        AUTH_SCREENS.some((p) => pathname?.startsWith(p))
    )
        return null;

    return <NotificationsSync />;
}
