import type { LockedCharacter, Tx } from './locked-character';

import type { CharacterGate } from '@/lib/server/systems/kit';
import { systemServerOf } from '@/lib/server/systems/lookup';
import type { Ruleset } from '@/lib/utils/battle/kit';
import type { Characteristics } from '@/systems/wfrp/rules/characteristics/keys';
import type { WfrpPending } from '@/systems/wfrp/rules/spell-state';

/** Puts on the sheet one part of what battles and spells left pending; runs even when that part is empty */
export interface PendingSettler<K extends keyof WfrpPending = keyof WfrpPending> {
    key: K;
    settle(input: {
        gate: CharacterGate;
        tx: Tx;
        locked: LockedCharacter;
        characteristics: Characteristics;
        pending: WfrpPending[K];
    }): Promise<{
        characteristics: Characteristics;
        settled: number;
        /** Stays queued for the next time */
        left?: WfrpPending[K];
        log?: Record<string, number>;
    }>;
}

/** What a module tells the assistant about each of the given heroes, in their order */
export type AiHeroPart = (
    campaignId: string,
    heroes: readonly { characteristics?: unknown }[]
) => Promise<readonly object[]>;

/** A group opens its own slots by augmenting it */
export interface WfrpServerExtensions {
    pendingSettlers?: readonly PendingSettler[];
    aiHeroParts?: readonly AiHeroPart[];
}

declare module '@/lib/server/systems/types' {
    interface SystemServerExtensions {
        wfrp?: WfrpServerExtensions;
    }
}

export const wfrpServerExt = (
    rules: Pick<Ruleset, 'system'>
): WfrpServerExtensions => systemServerOf(rules).ext?.wfrp ?? {};
