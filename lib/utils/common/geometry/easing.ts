import { clamp } from '@/lib/utils/common/clamp';

/** The cubic ease of a value that is already within 0..1. */
export const smoothUnit = (t: number): number => t * t * (3 - 2 * t);

/** GLSL `smoothstep`; the edges must differ. */
export const smoothstep = (from: number, to: number, value: number): number =>
    smoothUnit(clamp((value - from) / (to - from), 0, 1));
