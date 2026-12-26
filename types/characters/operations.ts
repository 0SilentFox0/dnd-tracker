import type { CharacterResources } from './state';

import type { CharacterLogKindValue } from '@/lib/constants/characters/log';
import type { formDataToCharacter } from '@/lib/utils/characters/character-form';
import type { HpChange } from '@/lib/utils/characters/hp';

/** Flat partial PATCH body: only the fields being written. */
export type CharacterFlatPatch = Partial<
    ReturnType<typeof formDataToCharacter>
>;

/** Values of the system's resource pools, kept under their own keys at the top level of `characters.resources` */
export type PoolValues = Record<string, number>;

export type ResourcesStored = CharacterResources;

export type RestBody = {
    kind: 'short' | 'long' | 'close' | 'session';
    characterIds: string[];
};

export type AwardXpBody = {
    characterIds: string[];
    amount: number;
    split: boolean;
    note?: string;
};

export type ResourcesEditBody = {
    pools?: PoolValues;
    hp?: number;
    tempHp?: number;
    hpChange?: HpChange;
    exhaustion?: number;
    dead?: boolean;
    reset?: true;
    charges?: Record<string, number>;
    slotsSpent?: Record<string, number>;
    /** Scales kept between battles; only the DM sets them */
    scales?: Record<string, number>;
    copies?: Record<string, number>;
};

export interface CharacterLogEntry {
    id: string;
    kind: CharacterLogKindValue;
    data: Record<string, unknown>;
    createdAt: string;
    actor: { id: string; displayName: string | null } | null;
}
