import { hashJson } from '@/lib/utils/battle/store/stable-json';

const CHUNK = 200;

interface Content {
    lore: unknown;
    facts: unknown;
    gallery: unknown;
}

export const profileHash = (p: Content): string =>
    hashJson({ lore: p.lore, facts: p.facts, gallery: p.gallery });

export interface ProfileReleasePlan<P> {
    inserts: P[];
    closes: string[];
    /** Newest validFrom among the open rows. */
    latest: number;
}

/** Which released rows end at the new version and which profiles start with it */
export function diffProfiles<P extends Content>(
    open: (Content & { id: string; validFrom: number })[],
    current: P[],
    idOf: (profile: P) => string
): ProfileReleasePlan<P> {
    const openHashes = new Map(open.map((row) => [row.id, profileHash(row)]));

    const now = new Map(current.map((p) => [idOf(p), profileHash(p)]));

    return {
        latest: open.reduce((max, row) => Math.max(max, row.validFrom), 0),
        inserts: current.filter(
            (p) => openHashes.get(idOf(p)) !== now.get(idOf(p))
        ),
        closes: [...openHashes]
            .filter(([id, hash]) => now.get(id) !== hash)
            .map(([id]) => id),
    };
}

export async function applyProfileDiff<P>(
    plan: ProfileReleasePlan<P>,
    write: {
        close: (ids: string[]) => Promise<unknown>;
        insert: (profiles: P[]) => Promise<unknown>;
    }
): Promise<void> {
    for (let i = 0; i < plan.closes.length; i += CHUNK)
        await write.close(plan.closes.slice(i, i + CHUNK));

    for (let i = 0; i < plan.inserts.length; i += CHUNK)
        await write.insert(plan.inserts.slice(i, i + CHUNK));
}
