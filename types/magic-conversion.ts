import type { MagicPayment } from '@/lib/utils/rules/magic-layers/schema';

export type ReserveView =
    | { kind: 'none' }
    | {
          kind: 'mana';
          name: string;
          color: string;
          left: number;
          max: number;
      }
    | {
          kind: 'slots' | 'copies';
          rows: {
              key: string;
              level: number;
              left: number;
              max: number;
              apart?: boolean;
          }[];
      }
    | { kind: 'charges'; left: number; max: number };

export interface ConvertedHeroRow {
    characterId: string;
    name: string;
    level: number;
    before: ReserveView;
    after: ReserveView;
    /** The reserve the hero had before the last switch comes back from the log */
    exact: boolean;
    prepared?: { spell: string; level: number; count: number }[];
}

export interface MagicConversion {
    from: MagicPayment;
    to: MagicPayment;
    /** false: every battle starts with a full reserve */
    persists: boolean;
    heroes: ConvertedHeroRow[];
    /** Heroes with no reserve on either side */
    idle: number;
    inBattle: boolean;
    expected: string;
}
