'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { localeKeys } from './keys';

import { localeApi } from '@/lib/api/locale';
import { useBrowserTimeZone } from '@/lib/i18n/use-time-zone-cookie';

export function useTimeZoneSetting(): {
    timeZone: string | null;
    browserZone: string;
    status: 'idle' | 'saved' | 'error';
    set: (next: string | null) => Promise<void>;
} {
    const router = useRouter();

    const queryClient = useQueryClient();

    const browserZone = useBrowserTimeZone();

    const { data } = useQuery({
        queryKey: localeKeys.all,
        queryFn: localeApi.get,
    });

    const [status, setStatus] = useState<'idle' | 'saved' | 'error'>('idle');

    const set = useCallback(
        async (next: string | null) => {
            setStatus('idle');

            try {
                await localeApi.set({ timeZone: next });
                await queryClient.invalidateQueries({
                    queryKey: localeKeys.all,
                });
                router.refresh();
                setStatus('saved');
            } catch {
                setStatus('error');
            }
        },
        [queryClient, router]
    );

    return { timeZone: data?.timeZone ?? null, browserZone, status, set };
}
