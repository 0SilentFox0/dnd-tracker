import type { createAdminClient } from '@/lib/supabase/admin';

export type StorageBucket = ReturnType<
    ReturnType<typeof createAdminClient>['storage']['from']
>;

type Entry = NonNullable<
    Awaited<ReturnType<StorageBucket['list']>>['data']
>[number];

const PAGE = 1000;

/** Everything directly under a prefix; folders come back with a null id. */
export async function listEntries(
    bucket: StorageBucket,
    prefix: string
): Promise<Entry[]> {
    const entries: Entry[] = [];

    for (let offset = 0; ; offset += PAGE) {
        const { data, error } = await bucket.list(prefix, {
            limit: PAGE,
            offset,
        });

        if (error) throw error;

        entries.push(...(data ?? []));

        if ((data?.length ?? 0) < PAGE) return entries;
    }
}
