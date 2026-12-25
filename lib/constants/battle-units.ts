export const UNIT_QUANTITY = { min: 1, max: 20 } as const;

/** The start of a battle builds a snapshot for every participant of the setup */
export const BATTLE_SETUP_LIMITS = {
    rows: 200,
    quantity: 100,
    participants: 500,
} as const;

type QuantityRange = { readonly min: number; readonly max: number };

export const clampUnitQuantity = (
    value: number,
    range: QuantityRange = UNIT_QUANTITY
) => Math.max(range.min, Math.min(range.max, Math.trunc(value) || range.min));
