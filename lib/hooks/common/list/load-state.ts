/** What a list needs to tell a failed load from an empty one; a failed refetch keeps what it shows */
export const loadStateOf = (query: {
    data?: unknown;
    isLoading?: boolean;
    isError?: boolean;
    error?: Error | null;
    refetch?: () => unknown;
}) => ({
    isLoading: !!query.isLoading,
    loadError: query.isError && !query.data ? query.error : null,
    reload: () => void query.refetch?.(),
});
