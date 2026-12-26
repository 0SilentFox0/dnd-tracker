import type { TerrainLabel } from '@/types/maps/terrain';

export const DEFAULT_LABEL_SIZE = 24;

export type LabelKind = NonNullable<TerrainLabel['kind']>;

export const LABEL_SIZE_STEPS = ['S', 'M', 'L'] as const;

export type LabelSizeStep = (typeof LABEL_SIZE_STEPS)[number];

const SIZE_FRACTION: Record<LabelSizeStep, number> = { S: 0.014, M: 0.022, L: 0.034 };

export const LABEL_SPACING: Record<LabelKind, number> = { region: 0.2, area: 0.1, city: 0.08, sea: 0.12 };

/** Label height in scene units: a fixed share of the long edge so S/M/L read the same on every map. */
export const labelSizeOf = (step: LabelSizeStep, size: { w: number; h: number }): number =>
    Math.round(Math.max(size.w, size.h) * SIZE_FRACTION[step]);

export function addLabel(
    labels: readonly TerrainLabel[],
    text: string,
    x: number,
    y: number,
    size = DEFAULT_LABEL_SIZE,
    kind?: LabelKind
): TerrainLabel[] {
    const trimmed = text.trim();

    if (!trimmed) return [...labels];

    const label: TerrainLabel = kind ? { text: trimmed, x, y, size, kind, spacing: LABEL_SPACING[kind] } : { text: trimmed, x, y, size };

    return [...labels, label];
}
