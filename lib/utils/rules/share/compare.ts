import { dropForeignIcons } from './refs';

import { stableStringify } from '@/lib/utils/common/records/stable-stringify';
import { nameKey } from '@/lib/utils/content/import/mapping';

export interface Comparable {
    id?: string;
    key?: string;
    name: string;
    ready?: string;
    enabled?: boolean;
    inBook?: boolean;
    playerNote?: string;
    ability?: { id?: string; name?: string };
}

export const numbered = (name: string, n: number, max: number) => {
    const suffix = ` ${n}`;

    return `${name.slice(0, max - suffix.length).trimEnd()}${suffix}`;
};

/** `name`, or `name 2`, `name 3`, …: the first nobody has */
export function freeName(
    name: string,
    taken: readonly string[],
    max: number
): string {
    const keys = new Set(taken.map(nameKey));

    let out = name;

    for (let n = 2; out && keys.has(nameKey(out)); n++)
        out = numbered(name, n, max);

    return out;
}

/** The stored name may carry the number an earlier import gave it */
function sameName(incoming: Comparable, stored: Comparable, max: number) {
    // an unnamed ready entry is translated on screen, so any name of the same one matches
    if (incoming.ready && incoming.ready === stored.ready)
        if (!incoming.name || !stored.name) return true;

    if (nameKey(incoming.name) === nameKey(stored.name)) return true;

    const n = / (\d+)$/.exec(stored.name)?.[1];

    return (
        n !== undefined &&
        nameKey(numbered(incoming.name, Number(n), max)) === nameKey(stored.name)
    );
}

function content(entry: Comparable): string {
    const {
        id: _id,
        key: _key,
        enabled: _enabled,
        inBook: _inBook,
        playerNote: _playerNote,
        name,
        ability,
        ...rest
    } = dropForeignIcons(entry).value;

    if (!ability) return stableStringify(rest);

    const { id: _abilityId, name: abilityName, ...body } = ability;

    return stableStringify({
        ...rest,
        ability:
            abilityName === name ? body : { ...body, name: abilityName },
    });
}

/** The same rule apart from its id and whether it is on */
export const isSameEntry = (
    incoming: Comparable,
    stored: Comparable,
    nameMax: number
) =>
    sameName(incoming, stored, nameMax) &&
    content(incoming) === content(stored);
