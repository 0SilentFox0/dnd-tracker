import { LOCATION_ORPHAN_MIN_AGE_MS } from '@/lib/constants/campaign/world';
import { sweepEach } from '@/lib/server/cron/sweep-each';
import { pickOrphanLocationFiles } from '@/lib/server/world/location/file-sweep';

export interface SweepOptions {
    olderThanMs?: number;
    signal?: AbortSignal;
}

interface SweepKind {
    log: string;
    list: (
        campaignId: string
    ) => Promise<Parameters<typeof pickOrphanLocationFiles>[0]>;
    /** Which of the names a profile or a released row of any campaign mentions */
    referenced: (names: string[]) => Promise<{ name: string }[]>;
    remove: (campaignId: string, names: string[]) => Promise<unknown>;
    /** Campaigns that may hold uploads, one list per source */
    holders: () => Promise<string[][]>;
}

/** Removes profile uploads that no profile references; copies and published templates point at the source campaign's storage, so references are searched across all campaigns. */
export function profileFileSweep({
    log,
    list,
    referenced,
    remove,
    holders,
}: SweepKind) {
    async function sweep(
        campaignId: string,
        { olderThanMs = LOCATION_ORPHAN_MIN_AGE_MS, signal }: SweepOptions = {}
    ): Promise<{ deleted: number }> {
        const files = await list(campaignId);

        if (files.length === 0) return { deleted: 0 };

        const used = await referenced(files.map((f) => f.name));

        const orphans = pickOrphanLocationFiles(
            files,
            used.map((r) => r.name),
            Date.now(),
            olderThanMs
        );

        signal?.throwIfAborted();
        await remove(campaignId, orphans);

        return { deleted: orphans.length };
    }

    async function sweepAll(signal?: AbortSignal) {
        const campaignIds = new Set((await holders()).flat());

        return sweepEach(campaignIds, sweep, log, signal);
    }

    return { sweep, sweepAll };
}
