import type {
    HudBlocksOf,
    HudBlockSpec,
    HudKey,
    HudRegistry,
} from './types';

const SUFFIX = '~2';

export const isCopy = (key: string) => key.endsWith(SUFFIX);

export const copyOf = <Id extends string>(id: Id): HudKey<Id> =>
    `${id}${SUFFIX}`;

export const baseOf = <Id extends string>(key: HudKey<Id>): Id =>
    (isCopy(key) ? key.slice(0, -SUFFIX.length) : key) as Id;

/** The registry plus the copies present in `blocks`, last in priority, never required */
export function withCopies<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: object
): HudRegistry<HudKey<Id>> {
    const present = blocks as Record<string, unknown>;

    const extended = registry as unknown as HudRegistry<HudKey<Id>>;

    const originals = registry.priority.filter(
        (id) =>
            registry.blocks[id].copy &&
            !isCopy(id) &&
            !!present[copyOf(id)] &&
            !extended.priority.includes(copyOf(id))
    );

    if (!originals.length) return extended;

    const copies = originals.map((id) => [
        copyOf(id),
        {
            ...registry.blocks[id],
            required: undefined,
            defaultOff: undefined,
            warnOff: undefined,
        },
    ]);

    return {
        blocks: { ...extended.blocks, ...Object.fromEntries(copies) },
        priority: [...extended.priority, ...originals.map(copyOf)],
    };
}

/** `key` may be a copy the registry does not hold yet */
export function audienceOf<Id extends string>(
    registry: HudRegistry<Id>,
    blocks: HudBlocksOf<string>,
    key: string
) {
    const specs: Record<string, HudBlockSpec> = registry.blocks;

    return blocks[key]?.see ?? (specs[key] ?? specs[baseOf(key)]).audience;
}

/** A copy is named after its original */
export const keyName = <Id extends string>(
    key: HudKey<Id>,
    nameOf: (id: Id) => string,
    asCopy: (name: string) => string
) => {
    const name = nameOf(baseOf<Id>(key));

    return isCopy(key) ? asCopy(name) : name;
};
