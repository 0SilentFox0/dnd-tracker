import type { TerrainLabel } from '@/types/terrain';

export const DEFAULT_LABEL_SIZE = 24;

export function addLabel(
    labels: readonly TerrainLabel[],
    text: string,
    x: number,
    y: number,
    size = DEFAULT_LABEL_SIZE
): TerrainLabel[] {
    const trimmed = text.trim();

    if (!trimmed) return [...labels];

    return [...labels, { text: trimmed, x, y, size }];
}
