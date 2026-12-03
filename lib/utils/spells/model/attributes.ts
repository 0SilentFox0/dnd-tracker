import type { AttributeEntry, SpellMagic } from './schema';

export function attributesOf(
    magic: Pick<SpellMagic, 'attribute'> | undefined
): AttributeEntry[] {
    const a = magic?.attribute;

    if (!a) return [];

    return Array.isArray(a) ? a : [a];
}
