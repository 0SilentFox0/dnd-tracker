import type { PurchaseError, PurchaseRequest } from './plan';

import type { Characteristics, LedgerEntry } from '@/systems/wfrp/rules/public';

export type PurchaseQuote =
    | { cost: number; from: number }
    | { error: PurchaseError };

/** XP off a purchase, paid for elsewhere */
export interface PurchaseDiscount {
    quote(c: Characteristics, request: PurchaseRequest): number | undefined;
    spend(c: Characteristics): Characteristics;
    /** Undo of a discounted purchase; null = the discount cannot be given back */
    restore(c: Characteristics, entry: LedgerEntry): Characteristics | null;
}

declare module '@/systems/wfrp/rules/extensions' {
    interface WfrpExtensions {
        purchaseDiscount?: PurchaseDiscount;
    }
}
