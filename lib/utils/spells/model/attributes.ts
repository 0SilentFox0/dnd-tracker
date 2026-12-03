import type { AttributeEntry, SpellMagic } from './schema';

export function attributesOf(
    magic: Pick<SpellMagic, 'attribute'> | undefined
): AttributeEntry[] {
    const a = magic?.attribute;

    if (!a) return [];

    return Array.isArray(a) ? a : [a];
}

/** Replaces the first entry (or clears the attribute when `entry` is undefined), keeping the list shape and the rest of the entries. */
export function withFirstAttribute(
    magic: Pick<SpellMagic, 'attribute'>,
    entry: AttributeEntry | undefined
): SpellMagic['attribute'] {
    const list = attributesOf(magic);

    const next = entry ? [entry, ...list.slice(1)] : list.slice(1);

    if (next.length === 0) return undefined;

    return Array.isArray(magic.attribute) ? next : next[0];
}
