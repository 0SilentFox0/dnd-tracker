import type { PurchaseQuote } from '@/systems/wfrp/rules/advancement/extension-types';
import type { Characteristics } from '@/systems/wfrp/rules/characteristics/keys';
import type { Tx } from '@/systems/wfrp/server/locked-character';

/** Character columns a purchase writes next to the ledger; they travel back in the response too */
export interface PurchasePatch {
    knownSpells?: string[];
}

/** An XP purchase whose goods the advancement does not know; both calls run under the row lock */
export interface PurchaseKind {
    quote(
        tx: Tx,
        input: {
            campaignId: string;
            characterId: string;
            key: string;
            characteristics: Characteristics;
            feats: ReadonlyMap<string, { abilities: unknown }>;
        }
    ): Promise<{ quote: PurchaseQuote; patch: PurchasePatch }>;
    undo(
        tx: Tx,
        input: { characterId: string; key: string }
    ): Promise<PurchasePatch>;
}

declare module '@/systems/wfrp/server/extensions' {
    interface WfrpServerExtensions {
        /** By the `kind` of the purchase */
        purchaseKinds?: Record<string, PurchaseKind>;
    }
}
