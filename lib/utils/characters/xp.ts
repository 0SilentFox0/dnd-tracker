import { xpForLevel } from '@/lib/constants/experience';
import { clamp } from '@/lib/utils/common/clamp';

export function xpProgress(
    experience: number,
    level: number
): { current: number; next: number | null; ratio: number } {
    const current = Math.max(0, experience);

    const next = xpForLevel(level + 1);

    if (next === null) return { current, next: null, ratio: 1 };

    const floor = xpForLevel(level) ?? 0;

    const ratio = clamp((current - floor) / Math.max(1, next - floor), 0, 1);

    return { current, next, ratio };
}
