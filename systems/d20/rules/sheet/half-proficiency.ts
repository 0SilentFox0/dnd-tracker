import type { ResolvedClassEntry } from '@/systems/d20/types/classes';

export const HALF_PROFICIENCY_FROM_LEVEL = 2;

export const d20HalfProficiency = (
    classes: readonly ResolvedClassEntry[]
): boolean =>
    classes.some(
        (entry) =>
            entry.class?.proficiencies.half === true &&
            entry.level >= HALF_PROFICIENCY_FROM_LEVEL
    );
