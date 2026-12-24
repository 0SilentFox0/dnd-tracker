import {
    baseRowsCache,
    baseRowsKey,
    type CampaignLayer,
} from '@/lib/db/layer/cache';
import type { LayerConfig } from '@/lib/db/layer/config';
import { type Ctx, type Row, toBaseWhere } from '@/lib/db/layer/shared';
import { stableStringify } from '@/lib/utils/battle/store/stable-json';

export const SIGNATURE_MAX = 600;

/** `id: "x"` / `id: { in: [...] }` only: answered from the full cached table instead of a cache entry per id set. */
export function idsOnly(rest: Row): string[] | null {
    const keys = Object.keys(rest);

    if (keys.length !== 1 || keys[0] !== 'id') return null;

    const id = rest.id;

    if (typeof id === 'string') return [id];

    if (
        id &&
        typeof id === 'object' &&
        Object.keys(id).length === 1 &&
        Array.isArray(id.in)
    )
        return id.in;

    return null;
}

/** Base rows visible at the campaign's version (before hides and overrides); shared across campaigns via the base cache. */
export async function baseVisible(
    ctx: Ctx,
    config: LayerConfig,
    layer: CampaignLayer,
    rest: Row
): Promise<Row[]> {
    const ids = idsOnly(rest);

    const signature = ids ? '*' : stableStringify(rest);

    const cacheable = signature.length <= SIGNATURE_MAX;

    if (!cacheable)
        return ctx.raw[config.base].findMany({
            where: toBaseWhere(rest, layer),
        });

    const key = baseRowsKey(layer, config.model, signature);

    let rows = baseRowsCache.get(key) as Row[] | undefined;

    if (!rows) {
        rows = (await ctx.raw[config.base].findMany({
            where: toBaseWhere(ids ? {} : rest, layer),
        })) as Row[];

        baseRowsCache.set(key, rows);
    }

    if (!ids) return rows;

    const wanted = new Set(ids);

    return rows.filter((r) => wanted.has(r.id));
}
