import { XP_THRESHOLDS } from '@/systems/d20/constants/experience';

export const d20XpFor = (level: number): number | null =>
    XP_THRESHOLDS[level] ?? null;
