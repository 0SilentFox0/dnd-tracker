import type { QueryKey } from '@tanstack/react-query';

import { SYSTEM_META, type SystemMeta } from '@/lib/utils/rules/systems/meta';

/** Keys of module queries that a change in a core domain makes stale; with `id`, only those of that entity */
export const moduleQueryKeys = (
    domain: string,
    campaignId: string,
    id?: string
): QueryKey[] =>
    (SYSTEM_META as readonly SystemMeta[])
        .flatMap((m) => m.staleQueries?.[domain] ?? [])
        .map((root) =>
            id === undefined ? [root, campaignId] : [root, campaignId, id]
        );
