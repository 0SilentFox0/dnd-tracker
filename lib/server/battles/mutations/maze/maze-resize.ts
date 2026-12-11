import { inBounds, parseCellKey } from '@/lib/utils/battle/grid/geometry';
import { mazeHeroes, onMazeField } from '@/lib/utils/battle/modes/maze';
import { fitPaint } from '@/lib/utils/battle/modes/maze/look-paint';
import { shapeOutside } from '@/lib/utils/battle/modes/maze/shape';
import { MAZE_TEXTS } from '@/lib/utils/battle/modes/maze/texts';
import { rejectAction } from '@/lib/utils/battle/store';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, MazeConfig } from '@/types/battle-grid';

export function resized(
    map: BattleMapConfig,
    size: number,
    participants: BattleParticipant[]
) {
    const next = { cols: size, rows: size };

    const oldShape = new Set(shapeOutside(map.maze?.shape, map.cols, map.rows));

    const inside = (key: string) => inBounds(next, parseCellKey(key));

    const heroIds = new Set(
        mazeHeroes(participants).map((h) => h.basicInfo.id)
    );

    if (
        participants.some(
            (p) =>
                onMazeField(p) &&
                !heroIds.has(p.basicInfo.id) &&
                !inBounds(next, p.battleData.position)
        )
    )
        rejectAction(MAZE_TEXTS.cellOutside);

    return {
        map: {
            ...map,
            ...next,
            blocked: (map.blocked ?? []).filter(
                (key) => !oldShape.has(key) && inside(key)
            ),
        },
        participants,
    };
}

export function fitLook(look: MazeConfig['look'], size: number) {
    if (!look) return look;

    const { paint: _paint, ...rest } = look;

    const paint = fitPaint(look.paint, size);

    return {
        ...rest,
        ...(paint && { paint }),
        zones: look.zones?.filter(
            (z) => z.rect.x + z.rect.w <= size && z.rect.y + z.rect.h <= size
        ),
        lights: look.lights?.filter((l) => l.x < size && l.y < size),
    };
}
