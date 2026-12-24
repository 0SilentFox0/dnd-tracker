import { allLevelResets } from '@/lib/utils/rules/systems';
import type {
    LevelResetColumns,
    LevelResetPart,
} from '@/lib/utils/rules/systems/types';

/** Columns a lowered level resets; by default of every installed part, so a module that is off leaves no stale data */
export const levelResetColumns = (
    change: { from: number; to: number },
    resets: readonly LevelResetPart[] = allLevelResets()
): LevelResetColumns =>
    change.to < change.from
        ? Object.assign({}, ...resets.map((reset) => reset(change)))
        : {};
