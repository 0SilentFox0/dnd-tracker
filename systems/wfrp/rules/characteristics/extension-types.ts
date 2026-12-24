import type { CharacteristicKey } from './constants';
import type { Characteristics } from './keys';
import type { CharacteristicParts } from './parts';
import type { SheetWfrpBlock } from './sheet-block';

import type { SheetBlockInput } from '@/lib/utils/rules/systems/types';

/** One key a group keeps in the `characteristics` column */
export interface CharacteristicReader {
    key: keyof CharacteristicParts;
    /** The valid state, or undefined */
    read(raw: unknown): unknown;
    /** What the sheet form may send; absent = the whole state */
    input?(raw: unknown): unknown;
    /** `open`: the DM edits it and everyone sees it; `private`: only operations write it, only the DM and the owner see it */
    access: 'open' | 'private';
    /** Stays on the sheet: a battle participant never carries it */
    sheetOnly?: true;
    /** A statblock cannot have it */
    heroOnly?: true;
}

export type CharacteristicModifiers = {
    characteristics: Partial<Record<CharacteristicKey, number>>;
    move: number;
    maxWounds: number;
};

/** Modifiers a group derives from its state; the base bakes them into the values every test reads */
export interface CharacteristicFold {
    modifiers(c: Characteristics): CharacteristicModifiers;
    /** Sheet line that explains the Wounds change */
    woundsLine: 'woundsMutation';
}

export type SheetPart = (
    input: Pick<SheetBlockInput, 'participant'> & {
        /** As stored, with the state of the groups */
        stored: Characteristics;
        /** Folded and burdened, what tests read */
        current: Characteristics;
    }
) => Partial<SheetWfrpBlock>;
