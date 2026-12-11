import { inBounds, parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { onMazeField } from '@/lib/utils/battle/modes/maze';
import { shapeOutside } from '@/lib/utils/battle/modes/maze/shape';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    GridPoint,
    MazeConfig,
} from '@/types/battle-grid';

export function resized(
    map: BattleMapConfig,
    size: number,
    participants: BattleParticipant[]
) {
    const next = { cols: size, rows: size };

    const oldShape = new Set(
        shapeOutside(map.maze?.shape, map.cols, map.rows)
    );

    const inside = (key: string) => inBounds(next, parseCellKey(key));

    const clamp = (p: GridPoint): GridPoint => ({
        x: Math.min(p.x, size - 1),
        y: Math.min(p.y, size - 1),
    });

    return {
        map: {
            ...map,
            ...next,
            blocked: (map.blocked ?? []).filter(
                (key) => !oldShape.has(key) && inside(key)
            ),
        },
        participants: participants.map((p) =>
            onMazeField(p)
                ? {
                      ...p,
                      battleData: {
                          ...p.battleData,
                          position: clamp(p.battleData.position),
                      },
                  }
                : p
        ),
    };
}

export const fitLook = (look: MazeConfig['look'], size: number) =>
    look && {
        ...look,
        zones: look.zones?.filter(
            (z) => z.rect.x + z.rect.w <= size && z.rect.y + z.rect.h <= size
        ),
        lights: look.lights?.filter((l) => l.x < size && l.y < size),
    };

