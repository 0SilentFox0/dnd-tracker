'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { localeApi } from '@/lib/api/locale';
import { localeKeys } from '@/lib/hooks/common/keys';
import {
    type SaveStatus,
    useSaveStatus,
} from '@/lib/hooks/common/save/useSaveStatus';
import { useBrowserTimeZone } from '@/lib/i18n/locale/use-time-zone-cookie';

export function useTimeZoneSetting(): {
    timeZone: string | null;
    browserZone: string;
    status: SaveStatus;
    set: (next: string | null) => Promise<void>;
} {
    const router = useRouter();

    const queryClient = useQueryClient();

    const browserZone = useBrowserTimeZone();

    const { data } = useQuery({
        queryKey: localeKeys.all,
        queryFn: localeApi.get,
    });

    const { status, track } = useSaveStatus();

    const set = useCallback(
        async (next: string | null) => {
            await track(async () => {
                await localeApi.set({ timeZone: next });
                await queryClient.invalidateQueries({
                    queryKey: localeKeys.all,
                });
                router.refresh();
            });
        },
        [queryClient, router, track]
    );

    return {
        timeZone: data?.timeZone ?? null,
        browserZone,
        status,
        set,
    };
}
