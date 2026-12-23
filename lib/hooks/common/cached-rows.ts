import type { QueryClient, QueryKey } from '@tanstack/react-query';

// invalidation alone keeps a first load that is already on its way, and its answer may predate the write
async function reload(client: QueryClient, queryKey: QueryKey) {
    await client.cancelQueries({ queryKey, exact: true });
    await client.invalidateQueries({ queryKey, exact: true });
}

/** Stores the record a write returned */
export function storeRecord<T>(
    client: QueryClient,
    queryKey: QueryKey,
    record: T
) {
    const state = client.getQueryState(queryKey);

    if (state && state.fetchStatus !== 'idle') void reload(client, queryKey);
    else client.setQueryData<T>(queryKey, record);
}

/**
 * Applies a write to a cached list instead of loading it again. `patch` returns null when the new rows
 * cannot be computed. A list that is loading or already invalidated is loaded as before.
 */
export function patchRows<T>(
    client: QueryClient,
    queryKey: QueryKey,
    patch: (rows: T[]) => T[] | null
) {
    const state = client.getQueryState<T[]>(queryKey);

    if (!state) return;

    const rows =
        state.data && state.fetchStatus === 'idle' && !state.isInvalidated
            ? patch(state.data)
            : null;

    if (!rows) return void reload(client, queryKey);

    // the list keeps its age, so changes made by other clients still arrive when it goes stale
    client.setQueryData<T[]>(queryKey, rows, {
        updatedAt: state.dataUpdatedAt,
    });
}

/** Replaces the row in place; a new row, or one whose sort key changed, goes where the server order puts it */
export function placeRow<T extends { id: string }>(
    rows: T[],
    row: T,
    order: (a: T, b: T) => number
): T[] {
    const current = rows.find((r) => r.id === row.id);

    if (current && order(current, row) === 0)
        return rows.map((r) => (r === current ? row : r));

    const rest = rows.filter((r) => r !== current);

    const at = rest.findIndex((r) => order(r, row) > 0);

    return at < 0
        ? [...rest, row]
        : [...rest.slice(0, at), row, ...rest.slice(at)];
}
