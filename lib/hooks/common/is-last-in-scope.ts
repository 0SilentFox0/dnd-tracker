import type { QueryClient } from '@tanstack/react-query';

/** For the callbacks of a scoped mutation: true when no other one of the scope runs or waits. */
export function isLastInScope(queryClient: QueryClient, scopeId: string) {
    return (
        queryClient.isMutating({
            predicate: (m) => m.options.scope?.id === scopeId,
        }) <= 1
    );
}
