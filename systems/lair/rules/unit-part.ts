import { lairStateData } from './state';

import type {
    ParticipantPart,
    UnitPartRow,
} from '@/lib/utils/rules/systems/types';
import { isStatblockUnit } from '@/systems/d20/rules/public';

/** A monster starts outside its lair with the legendary resistances it has now as the baseline */
export const lairUnitPart: ParticipantPart<UnitPartRow> = (p, { row }) =>
    isStatblockUnit(row)
        ? {
              ...p,
              battleData: {
                  ...p.battleData,
                  ...lairStateData(p, {
                      active: false,
                      baseResistances: row.legendaryResistances,
                  }),
              },
          }
        : p;
