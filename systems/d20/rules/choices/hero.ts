import type { AbilityKey } from '@/lib/constants/abilities';

export interface ChoiceHero {
    level: number;
    scores: Record<AbilityKey, number>;
    skills: unknown;
    classMode: boolean;
}
