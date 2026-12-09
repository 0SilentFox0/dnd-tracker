import type { ResolvedClassEntry } from '@/types/classes';

export const d20HalfProficiency = (
    classes: readonly ResolvedClassEntry[]
): boolean => classes.some((entry) => entry.class?.halfProficiency === true);
