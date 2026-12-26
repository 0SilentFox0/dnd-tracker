'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';

import { useLeaveAfterSave } from '@/lib/hooks/common/confirm/useUnsavedChangesGuard';

/** The leave after a write: router.push + router.refresh, so the target server page re-reads the data. */
export function useNavigateFresh(): (href: string) => void {
    const router = useRouter();

    const leave = useLeaveAfterSave();

    return useCallback(
        (href: string) =>
            leave(() => {
                router.push(href);
                router.refresh();
            }),
        [leave, router]
    );
}
