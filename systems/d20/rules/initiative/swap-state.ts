import { isRecord } from '@/lib/utils/common/is-record';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import { D20_SCENE } from '@/systems/d20/rules/scene-state';
import {
    d20State,
    registerD20Ext,
    withD20State,
} from '@/systems/d20/rules/state';
import type { BattleParticipant } from '@/types/battle';

declare module '@/systems/d20/rules/public' {
    interface D20ParticipantState {
        initiativeSwapUsed?: true;
    }
}

registerD20Ext({
    key: 'initiativeSwap',
    read: (ext) =>
        isRecord(ext) && ext.used === true
            ? { initiativeSwapUsed: true as const }
            : {},
    write: (state) => (state.initiativeSwapUsed ? { used: true } : undefined),
});

export const swapUsed = (p: BattleParticipant): boolean =>
    d20State(p).initiativeSwapUsed === true;

export const markSwapUsed = (p: BattleParticipant): BattleParticipant =>
    withD20State(p, { initiativeSwapUsed: true });

export interface SwapRequest {
    actorId: string;
    allyId: string;
}

const parseRequests = (raw: unknown): { requests: SwapRequest[] } | undefined =>
    isRecord(raw) && Array.isArray(raw.requests)
        ? {
              requests: raw.requests.flatMap((r) =>
                  isRecord(r) &&
                  typeof r.actorId === 'string' &&
                  typeof r.allyId === 'string'
                      ? [{ actorId: r.actorId, allyId: r.allyId }]
                      : []
              ),
          }
        : undefined;

export const SWAP_SCENE = D20_SCENE.extend('initiativeSwap', parseRequests);

export const swapRequestsOf = (slot: SystemSlot | undefined): SwapRequest[] =>
    SWAP_SCENE.read(slot)?.requests ?? [];

/** An empty list is never written into a slot that has none */
export function withSwapRequests(
    slot: SystemSlot | undefined,
    requests: SwapRequest[]
): SystemSlot | undefined {
    if (requests.length === 0 && swapRequestsOf(slot).length === 0)
        return slot;

    return SWAP_SCENE.write({ requests }, slot);
}
