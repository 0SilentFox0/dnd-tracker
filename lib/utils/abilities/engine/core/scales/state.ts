import { clamp } from '@/lib/utils/common/clamp';
import type { BattleParticipant } from '@/types/battle';
import type { ScaleState } from '@/types/battle/scales';

export const scaleStateOf = (
    p: BattleParticipant,
    id: string
): ScaleState | undefined => p.battleData.scales?.[id];

/** Rounded (kept scales are integers) and clamped to the bounds; a participant without the scale is returned as is */
export function withScale(
    p: BattleParticipant,
    id: string,
    value: number
): BattleParticipant {
    const state = scaleStateOf(p, id);

    if (!state) return p;

    const next = clamp(Math.round(value), state.min, state.max);

    return next === state.value
        ? p
        : {
              ...p,
              battleData: {
                  ...p.battleData,
                  scales: {
                      ...p.battleData.scales,
                      [id]: { ...state, value: next },
                  },
              },
          };
}
