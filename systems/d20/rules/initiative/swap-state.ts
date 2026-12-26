import { isRecord } from '@/lib/utils/common/records/is-record';
import {
    defineModuleExt,
    participantExt,
} from '@/lib/utils/rules/systems/module-ext';
import type { SystemSlot } from '@/lib/utils/rules/systems/slot';
import { D20_SCENE } from '@/systems/d20/rules/scene-state';
import { D20_STATE } from '@/systems/d20/rules/state';
import type { BattleParticipant } from '@/types/battle';

const INITIATIVE_SWAP = participantExt(
    defineModuleExt(D20_STATE, 'initiativeSwap', {
        parse: (raw) =>
            isRecord(raw) && raw.used === true
                ? { used: true as const }
                : undefined,
    })
);

export const swapUsed = (p: BattleParticipant): boolean =>
    INITIATIVE_SWAP.of(p) !== undefined;

export const markSwapUsed = (p: BattleParticipant): BattleParticipant =>
    INITIATIVE_SWAP.with(p, { used: true });

export interface SwapRequest {
    actorId: string;
    allyId: string;
}

const parseRequests = (
    raw: unknown
): { requests: SwapRequest[] } | undefined =>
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
    if (requests.length === 0 && swapRequestsOf(slot).length === 0) return slot;

    return SWAP_SCENE.write({ requests }, slot);
}
