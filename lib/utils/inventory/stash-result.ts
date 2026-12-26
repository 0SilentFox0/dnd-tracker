import type {
    Coin,
    InventoryLogKindValue,
} from '@/lib/constants/characters/inventory';
import type { GrantPlan } from '@/lib/utils/items/grant';
import type { StashState } from '@/types/characters/inventory';

export type ItemFields = {
    name: string;
    description?: string;
    quantity: number;
    consumable: boolean;
    parameter?: string;
    spellId?: string;
    worthGp?: number;
    ingredient?: string;
};

/** A field left out stays as stored; null clears; `quantityChange` counts from the stored number */
export type ItemEdit = Partial<
    Omit<ItemFields, 'worthGp' | 'ingredient' | 'parameter' | 'spellId'>
> & {
    worthGp?: number | null;
    ingredient?: string | null;
    quantityChange?: number;
};

export type StashAction =
    | { action: 'spend'; amount: number; coin: Coin; note: string }
    | { action: 'gain'; amount: number; coin: Coin; note?: string }
    | { action: 'setMoney'; gp?: number; sp?: number; cp?: number }
    | ({ action: 'addItem' } & ItemFields)
    | ({ action: 'editItem'; itemId: string } & ItemEdit)
    | { action: 'useItem'; itemId: string }
    | { action: 'removeItem'; itemId: string }
    | { action: 'stash'; slot: string }
    | { action: 'equip'; artifactId: string; slot?: 'shield' }
    | {
          action: 'grant';
          artifactId: string;
          baseId?: string;
          quantity?: number;
          parameter?: string;
          spellId?: string;
      }
    | { action: 'revoke'; artifactId: string }
    | { action: 'attune'; ref: string }
    | { action: 'unattune'; ref: string };

export type StashActionName = StashAction['action'];

export const StashError = {
    NOT_ENOUGH_MONEY: 'NOT_ENOUGH_MONEY',
    MONEY_OVERFLOW: 'MONEY_OVERFLOW',
    ITEM_NOT_FOUND: 'ITEM_NOT_FOUND',
    SLOT_EMPTY: 'SLOT_EMPTY',
    UNKNOWN_SLOT: 'UNKNOWN_SLOT',
    NOT_IN_STASH: 'NOT_IN_STASH',
    NO_SLOT_FOR_ARTIFACT: 'NO_SLOT_FOR_ARTIFACT',
    ALREADY_IN_STASH: 'ALREADY_IN_STASH',
    ITEMS_DISABLED: 'ITEMS_DISABLED',
    ITEM_NOT_HELD: 'ITEM_NOT_HELD',
    ATTUNEMENT_NOT_REQUIRED: 'ATTUNEMENT_NOT_REQUIRED',
    ALREADY_ATTUNED: 'ALREADY_ATTUNED',
    ATTUNEMENT_LIMIT: 'ATTUNEMENT_LIMIT',
    ITEM_NOT_ATTUNED: 'ITEM_NOT_ATTUNED',
} as const;

export type StashErrorCode = (typeof StashError)[keyof typeof StashError];

type Log = {
    kind: InventoryLogKindValue;
    delta: Record<string, unknown>;
    note: string | null;
};

export type StashResult =
    | { ok: true; state: StashState; log: Log }
    | { ok: false; error: StashErrorCode };

export const ok = (
    state: StashState,
    kind: InventoryLogKindValue,
    delta: Record<string, unknown>,
    note: string | null = null
): StashResult => ({
    ok: true,
    state,
    log: { kind, delta, note },
});

export const fail = (error: StashErrorCode): StashResult => ({
    ok: false,
    error,
});

export type Of<N extends StashActionName> = Extract<StashAction, { action: N }>;

export type ItemsCtx = {
    items?: { enabled: boolean; limit: number; attunable: boolean };
    name?: string;
};

export type StashCtx = {
    newItemId: string;
    artifactSlotType?: string;
    /** The equipped artifact may take the shield cell as a second weapon (`fitsSecondHand`) */
    secondHand?: boolean;
    grant?: GrantPlan;
    isDM?: boolean;
    coinValue?: Record<Coin, number>;
} & ItemsCtx;
