import type { StashResult } from '@/lib/utils/systems-kit/items';
import type { StashState } from '@/types/characters/inventory';

export type Income = {
    id: string;
    state: StashState;
    log: Extract<StashResult, { ok: true }>['log'];
};
