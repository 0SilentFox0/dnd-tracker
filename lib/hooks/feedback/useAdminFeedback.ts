'use client';

import { useState } from 'react';
import {
    useInfiniteQuery,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';

import { feedbackKeys } from './keys';

import {
    getAdminFeedback,
    getAdminFeedbackItem,
    updateAdminFeedbackStatus,
} from '@/lib/api/feedback';
import type { FeedbackStatus } from '@/lib/constants/platform/feedback';
import type { FeedbackPage } from '@/types/platform/feedback';

export function useAdminFeedback() {
    const queryClient = useQueryClient();

    const [selectedId, setSelectedId] = useState<string | null>(null);

    const list = useInfiniteQuery({
        queryKey: feedbackKeys.list(),
        queryFn: ({ pageParam }) => getAdminFeedback(pageParam),
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (last) => last.next ?? undefined,
        refetchOnWindowFocus: false,
    });

    const details = useQuery({
        queryKey: feedbackKeys.item(selectedId ?? ''),
        queryFn: () => getAdminFeedbackItem(selectedId as string),
        enabled: !!selectedId,
        refetchOnWindowFocus: false,
    });

    const changeStatus = useMutation({
        mutationFn: (status: FeedbackStatus) =>
            updateAdminFeedbackStatus(selectedId as string, status),
        onSuccess: ({ id, status }) => {
            queryClient.setQueryData(
                feedbackKeys.list(),
                (
                    data:
                        | { pages: FeedbackPage[]; pageParams: unknown[] }
                        | undefined
                ) =>
                    data && {
                        ...data,
                        pages: data.pages.map((page) => ({
                            ...page,
                            items: page.items.map((item) =>
                                item.id === id ? { ...item, status } : item
                            ),
                        })),
                    }
            );
            void queryClient.invalidateQueries({
                queryKey: feedbackKeys.item(id),
            });
        },
    });

    return {
        items: list.data?.pages.flatMap((page) => page.items) ?? [],
        loading: list.isPending,
        error: list.isError || details.isError || changeStatus.isError,
        hasMore: !!list.hasNextPage,
        loadingMore: list.isFetchingNextPage,
        loadMore: () => void list.fetchNextPage(),
        refresh: () => void list.refetch(),
        refreshing: list.isFetching && !list.isFetchingNextPage,
        selection: {
            id: selectedId,
            select: setSelectedId,
            details: details.data ?? null,
            failed: details.isError,
            retry: () => void details.refetch(),
        },
        status: {
            change: (status: FeedbackStatus) => changeStatus.mutate(status),
            saving: changeStatus.isPending,
        },
    };
}
