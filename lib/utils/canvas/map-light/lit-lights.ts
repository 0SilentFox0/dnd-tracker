import { cellCenter, gridMetrics } from '@/lib/utils/battle/grid/layout';
import { edgeSegment } from '@/lib/utils/battle/grid/obstacles/edge-keys';
import { visibilityPolygon } from '@/lib/utils/battle/vision/polygon';
import type { LitLight } from '@/lib/utils/canvas/map-light/paint-lighting';
import type { GridKind, MapLight } from '@/types/battle/grid';

export function litLightsOf(
    grid: GridKind,
    lights: readonly MapLight[],
    walls: Iterable<string>
): LitLight[] {
    const segments = [...walls].map((key) => {
        const [a, b] = edgeSegment(grid, key);

        return { a, b };
    });

    const unitsPerCell = gridMetrics(grid).rowStep;

    return lights.map((light) => {
        const center = cellCenter(light, grid);

        return {
            light,
            center,
            polygon: visibilityPolygon(center, segments, light.radius * unitsPerCell),
        };
    });
}
