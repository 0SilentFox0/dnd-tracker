import type { changedFields } from '@/lib/utils/common/records/changed-fields';
import type { SpecialItem } from '@/types/characters/inventory';

export const itemFormOf = (item: SpecialItem | null) => ({
    name: item?.name ?? '',
    description: item?.description ?? '',
    quantity: String(item?.quantity ?? 1),
    consumable: item?.consumable ?? false,
    worthGp: item?.worthGp === undefined ? '' : String(item.worthGp),
    ingredient: item?.ingredient ?? '',
});

export type ItemForm = ReturnType<typeof itemFormOf>;

interface ItemValues {
    name: string;
    description: string | undefined;
    quantity: number;
    consumable: boolean;
    worthGp: number | undefined;
    ingredient: string | undefined;
}

/** The changed fields of an item; the quantity goes as a difference */
export function editItemBody(
    itemId: string,
    changed: ReturnType<typeof changedFields<ItemForm>>,
    fields: ItemValues,
    opened: ItemForm
) {
    return {
        action: 'editItem' as const,
        itemId,
        ...('name' in changed && { name: fields.name }),
        ...('description' in changed && {
            description: fields.description ?? '',
        }),
        ...('quantity' in changed && {
            quantityChange: fields.quantity - Number(opened.quantity),
        }),
        ...('consumable' in changed && { consumable: fields.consumable }),
        ...('worthGp' in changed && { worthGp: fields.worthGp ?? null }),
        ...('ingredient' in changed && {
            ingredient: fields.ingredient ?? null,
        }),
    };
}
