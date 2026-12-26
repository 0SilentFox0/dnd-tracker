'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { notificationKeys } from './keys';

import { markMyNotificationsRead } from '@/lib/api/notifications';
import type {
    MarkMyNotificationsReadData,
    MyNotification,
} from '@/types/platform/notifications';

export function useMarkMyRead() {
    const queryClient = useQueryClient();

    const mutation = useMutation({
        mutationFn: markMyNotificationsRead,
        onMutate: async ({ ids, all }: MarkMyNotificationsReadData) => {
            await queryClient.cancelQueries({
                queryKey: notificationKeys.mine(),
            });
            queryClient.setQueryData<MyNotification[]>(
                notificationKeys.mine(),
                (list) => (all ? [] : list?.filter((n) => !ids?.includes(n.id)))
            );
        },
        onSettled: () =>
            void queryClient.invalidateQueries({
                queryKey: notificationKeys.all,
            }),
    });

    return {
        markRead: (data: MarkMyNotificationsReadData) =>
            mutation.mutateAsync(data).then(
                () => undefined,
                () => undefined
            ),
    };
}
