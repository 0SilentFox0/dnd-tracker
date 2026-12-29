import type { CharacterResources } from '@/types/characters/state';

export type Charge = NonNullable<CharacterResources['charges']>[string];

export type Refill = Pick<Charge, 'rest' | 'regain'>;

export interface ReserveUnit {
    /** Slot key or pool key; null: a place for a copy nobody prepared */
    key: string | null;
    level: number;
    value: number;
    max: number;
    refill?: Refill;
    /** The system names this set of slots apart from the levels */
    apart?: boolean;
}

export type Reserve =
    | { kind: 'none' }
    | { kind: 'mana'; max: number; refill: Refill }
    | { kind: 'slots' | 'copies' | 'charges'; units: ReserveUnit[] };

/** Only what a spell payment leaves on the sheet */
export interface MagicMarks {
    slotsSpent?: Record<string, number>;
    charges?: Record<string, Charge>;
}
