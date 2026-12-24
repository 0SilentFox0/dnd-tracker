import type { StashResult } from '@/lib/utils/inventory/stash-result';
import type { StashState } from '@/types/inventory';

export type Income = {
    id: string;
    state: StashState;
    log: Extract<StashResult, { ok: true }>['log'];
};
