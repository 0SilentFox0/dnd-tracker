import { nestedId, stableJson } from './identity';
import type { ExistingEntry } from './types';

import type { AdaptedEntry } from '@/lib/server/compendium-import/types';
import { isRecord } from '@/lib/utils/common/records/is-record';

/** Keys come from campaign bundles too, where any text passes */
function parsedKey(key: string): unknown {
    try {
        return JSON.parse(key);
    } catch {
        return null;
    }
}

function placeOf(key: string) {
    const identity = parsedKey(key);

    if (!Array.isArray(identity)) return null;

    const parent: unknown = identity.at(-1);

    if (!Array.isArray(parent) || !parent.length) return null;

    return {
        series: stableJson([...identity.slice(0, -1), parent.slice(0, -1)]),
        at: Number(parent.at(-1)),
    };
}

/** Section ids are built from the key, `${id}-row` included */
function renameId(value: unknown, from: string, to: string): unknown {
    if (typeof value === 'string')
        return value === from || value.startsWith(`${from}-`)
            ? to + value.slice(from.length)
            : value;

    if (Array.isArray(value)) return value.map((v) => renameId(v, from, to));

    return isRecord(value)
        ? Object.fromEntries(
              Object.entries(value).map(([k, v]) => [k, renameId(v, from, to)])
          )
        : value;
}

/**
 * Until 2026-12-24 the chapters a DM left out were cut from the file, so the rest were stored under a
 * smaller place. Such an entry keeps its stored key: the page, its section ids and its history stay the same.
 * Chapters that share a name cannot be told apart this way and go by their place only.
 */
export function keepStoredKeys(
    entries: AdaptedEntry[],
    existing: readonly ExistingEntry[]
) {
    const storedKeys = new Map<string, string>();

    const known = new Set(existing.map((e) => e.key));

    const wanted = new Map<string, { key: string; at: number } | null>();

    for (const { key, positional } of entries) {
        const place = positional ? placeOf(key) : null;

        if (place)
            wanted.set(
                place.series,
                wanted.has(place.series) ? null : { key, at: place.at }
            );
    }

    if (wanted.size)
        for (const { key, kind, missing } of existing) {
            if (kind !== 'scenarioPages' || missing) continue;

            const place = placeOf(key);

            const entry = place && wanted.get(place.series);

            if (
                entry &&
                place.at < entry.at &&
                !known.has(entry.key) &&
                !storedKeys.has(entry.key)
            )
                storedKeys.set(entry.key, key);
        }

    return {
        storedKeys,
        entries: entries.map((entry) => {
            const key = storedKeys.get(entry.key);

            return key
                ? {
                      ...entry,
                      key,
                      body: renameId(
                          entry.body,
                          nestedId(entry.key),
                          nestedId(key)
                      ) as AdaptedEntry['body'],
                  }
                : entry;
        }),
    };
}
