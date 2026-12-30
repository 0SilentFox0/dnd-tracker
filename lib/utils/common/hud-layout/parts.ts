import { orderedIds } from './screen-draft';

import { isRecord } from '@/lib/utils/common/records/is-record';
import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';

/** The parts a block is made of; `fixed` ones cannot be hidden */
export interface HudPartsSpec<P extends string = string> {
    ids: readonly P[];
    fixed?: readonly P[];
}

export interface HudPartList<P extends string = string> {
    order?: P[];
    hidden?: P[];
}

export type HudParts<K extends string = string> = Partial<
    Record<K, HudPartList>
>;

export type HudPartsRegistry = Record<string, HudPartsSpec>;

/** Every part in its place and the ones drawn */
export function arrangeParts<P extends string>(
    spec: HudPartsSpec<P>,
    list?: HudPartList
): { all: P[]; shown: P[] } {
    const all = orderedIds(spec.ids, list?.order) as P[];

    const hidden = new Set<string>(list?.hidden);

    return { all, shown: all.filter((id) => !hidden.has(id)) };
}

/** Unknown, fixed and repeated ids dropped, all hidden repaired; undefined = the default */
function cleanPartList(
    spec: HudPartsSpec,
    raw: unknown
): HudPartList | undefined {
    if (!isRecord(raw)) return undefined;

    const known = (value: unknown) =>
        Array.isArray(value)
            ? [...new Set(value)].filter((id): id is string =>
                  spec.ids.includes(id as string)
              )
            : [];

    const order = orderedIds(spec.ids, known(raw.order));

    const off = new Set(known(raw.hidden));

    spec.fixed?.forEach((id) => off.delete(id));

    const hidden =
        off.size < spec.ids.length ? spec.ids.filter((id) => off.has(id)) : [];

    const list: HudPartList = {
        ...(!jsonEqual(order, spec.ids) && { order }),
        ...(hidden.length && { hidden }),
    };

    return list.order || list.hidden ? list : undefined;
}

/** `parts` with one block's list replaced; the default is not stored */
export function withPartList(
    registry: HudPartsRegistry,
    parts: HudParts,
    block: string,
    list: HudPartList | undefined
): HudParts {
    const next = { ...parts };

    const clean = cleanPartList(registry[block], list);

    if (clean) next[block] = clean;
    else delete next[block];

    return next;
}

export const readParts = (
    registry: HudPartsRegistry,
    raw: unknown
): HudParts =>
    isRecord(raw)
        ? Object.keys(registry).reduce<HudParts>(
              (parts, block) =>
                  withPartList(
                      registry,
                      parts,
                      block,
                      raw[block] as HudPartList
                  ),
              {}
          )
        : {};
