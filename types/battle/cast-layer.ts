import type { MagicPayment } from '@/lib/utils/rules/magic-layers/schema';

/** How a hero pays for spells when the campaign changes it; absent: the system's own resource */
export interface CastLayer {
    /** Only in a player's copy: the hero pays with a scale of the DM, its prices are cut */
    veiled?: true;
    pay: MagicPayment;
    prices: number[];
    healthPrices: number[];
    shortfall: 'refuse' | 'health';
    /** The price follows the spell's weight, not its level */
    weight?: { perUnit: number; healthPerUnit: number };
    /** What a failed test of the base costs on a layer with `weight` */
    testFail?: 'full' | 'half' | 'none';
    /** Highest spell level a cast may be raised to */
    top: number;
    raise: boolean;
    /** The maximum of mana comes from the slot table, so a bonus of slots adds to it */
    tabled?: true;
    /** Places for prepared copies by level, only for the payment by copies */
    places?: Record<string, number>;
    /** Spells behind the copies or charges, for the effects that give or take one */
    spells?: Record<string, { name: string; level: number }>;
}
