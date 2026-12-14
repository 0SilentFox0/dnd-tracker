import { ParticipantSourceType } from '@/lib/constants/battle';
import { cellKey, footprint, footprintSizeOf } from '@/lib/utils/battle/grid';
import { hasMapMode } from '@/lib/utils/battle/modes/registry';
import { slotKey, startCellError, startsBySlot } from '@/lib/utils/battle/placement';
import type {
    BattleParticipant,
    BattlePreparationParticipant,
} from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

export type StartPlacementSlot =
    | { type: typeof ParticipantSourceType.CHARACTER; id: string; reserved: boolean }
    | {
          type: typeof ParticipantSourceType.UNIT;
          id: string;
          instanceNumber: number;
          reserved: boolean;
      };

const keyOf = (slot: StartPlacementSlot): string =>
    slotKey(
        slot.type,
        slot.id,
        slot.type === ParticipantSourceType.UNIT ? slot.instanceNumber - 1 : 0
    );

/** Setup starts become initial positions; an invalid start leaves the participant without a position (the server does not auto-place). */
export function applyStartPositions(
    map: BattleMapConfig | null,
    setup: BattlePreparationParticipant[],
    slots: StartPlacementSlot[],
    built: BattleParticipant[]
): BattleParticipant[] {
    if (!map || hasMapMode(map) || !setup.some((e) => e.starts?.length)) return built;

    const starts = startsBySlot(setup);

    const grid = map.gridType ?? 'square';

    const taken = new Set<string>();

    return built.map((p, i) => {
        const slot = slots[i];

        const to = slot && !slot.reserved ? starts[keyOf(slot)] : null;

        if (!to) return p;

        const size = footprintSizeOf(p, grid);

        if (startCellError(map, { size, to, taken }) !== null) return p;

        for (const c of footprint(to, size, grid)) taken.add(cellKey(c));

        return { ...p, battleData: { ...p.battleData, position: to } };
    });
}
