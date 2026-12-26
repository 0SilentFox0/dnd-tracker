import { sessionUsedOf, sessionUsedRecord } from './percentile/session-power';
import {
    isPendingEmpty,
    mergePending,
    pendingOf,
    readPending,
    takePending,
} from './spell-state';
import { wfrpState } from './state';

import { isRecord } from '@/lib/utils/common/records/is-record';
import type { PersistAddition } from '@/lib/utils/rules/systems/types';

interface AddedRecord<T> {
    /** What the last completion put on the sheet */
    given?: T;
    /** What the sheet had already settled when a rollback asked for it back */
    kept?: T;
    /** Opposite-sign corruption queued before `given` */
    floor?: number;
}

const recordOf = <T>(parts: AddedRecord<T>): AddedRecord<T> | undefined =>
    Object.keys(parts).length > 0 ? parts : undefined;

/** Corruption and ailments the sheet has not seen yet */
export const wfrpAddPending: PersistAddition = {
    key: 'wfrpPending',

    add({ participant }, { resources, record }) {
        const kept = readPending(isRecord(record) ? record.kept : undefined);

        const earned = wfrpState(participant).pending ?? {};

        const before = pendingOf(resources);

        const after = mergePending(before, takePending(earned, kept).left);

        const from = before.corruption ?? 0;

        // the queue is bounded: less than earned may have fitted in
        const given = readPending({
            corruption: (after.corruption ?? 0) - from,
            ailments: after.ailments?.slice(before.ailments?.length ?? 0),
        });

        const opposite = from * (given.corruption ?? 0) < 0;

        return {
            resources: {
                ...resources,
                wfrpPending: isPendingEmpty(after) ? undefined : after,
            },
            record: recordOf({
                ...(!isPendingEmpty(given) && { given }),
                ...(!isPendingEmpty(kept) && { kept }),
                ...(opposite && { floor: from }),
            }),
        };
    },

    takeBack({ resources, record }) {
        if (!isRecord(record)) return { resources };

        const { left, missing } = takePending(
            pendingOf(resources),
            readPending(record.given),
            readPending({ corruption: record.floor }).corruption
        );

        const kept = mergePending(readPending(record.kept), missing);

        return {
            resources: {
                ...resources,
                wfrpPending: isPendingEmpty(left) ? undefined : left,
            },
            record: isPendingEmpty(kept) ? undefined : { kept },
        };
    },
};

const keysIn = (record: unknown, part: 'given' | 'kept'): string[] => {
    const raw = isRecord(record) ? record[part] : undefined;

    return Array.isArray(raw)
        ? raw.filter((v): v is string => typeof v === 'string')
        : [];
};

const withUsed = (used: string[]) =>
    used.length > 0 ? sessionUsedRecord(used) : undefined;

/** Powers spent in battle; `kept` are those a new session has renewed since */
export const wfrpAddSessionUsed: PersistAddition = {
    key: 'sessionUsed',

    add({ participant }, { resources, record }) {
        const kept = keysIn(record, 'kept');

        const before = sessionUsedOf(resources);

        const given = (wfrpState(participant).sessionUsed ?? []).filter(
            (key, i, all) =>
                all.indexOf(key) === i &&
                !kept.includes(key) &&
                !before.includes(key)
        );

        return {
            resources: {
                ...resources,
                sessionUsed: withUsed([...before, ...given]),
            },
            record: recordOf({
                ...(given.length > 0 && { given }),
                ...(kept.length > 0 && { kept }),
            }),
        };
    },

    takeBack({ resources, record }) {
        const given = keysIn(record, 'given');

        const before = sessionUsedOf(resources);

        const kept = [
            ...keysIn(record, 'kept'),
            ...given.filter((key) => !before.includes(key)),
        ];

        return {
            resources: {
                ...resources,
                sessionUsed: withUsed(
                    before.filter((key) => !given.includes(key))
                ),
            },
            record: kept.length > 0 ? { kept } : undefined,
        };
    },
};
